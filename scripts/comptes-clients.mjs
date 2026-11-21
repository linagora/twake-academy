#!/usr/bin/env node
// Comptes clients : crée les comptes des personnes invitées (clients/<id>/invites.local.yml), chiffre leurs mots
// de passe en bcrypt (htpasswd du conteneur httpd) et les range dans OpenBao (twake-academy/comptes-clients :
// htpasswd pour oauth2-proxy, nginx-comptes pour nginx). Spécification : docs/superpowers/specs/2026-11-21-connexion-espaces-design.md.
//
// Mots de passe en clair : clients/<id>/mots-de-passe.local.txt (ignoré par Git et Docker), jamais affichés.
//
// Usage : node scripts/comptes-clients.mjs [--reinitialiser <id-client>…] [--retirer]
//           (KB_BAO_TOKEN, KB_BAO_ADDR, KB_BAO_NAMESPACE fournis par scripts/deploy-k8s.sh comptes)
//           --retirer confirme le retrait des personnes absentes des fichiers d'invités (refusé sinon).
//         node scripts/comptes-clients.mjs --essai   (sans OpenBao : dist/clients-config/comptes-essai/)
//         KB_DOCKER='sudo docker' pour le chiffrement bcrypt si Docker demande sudo.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadClients } from '../src/config/clients.mjs';
import { readInvites } from './lib/content.mjs';
import { comptesDepuisInvites, controlerFichiersInvites, controlerRetraits, htpasswd, lireHtpasswd, lireTableNginx, nouveauMotDePasse, planifier, tableNginx } from './lib/comptes.mjs';

const args = process.argv.slice(2);
const essai = args.includes('--essai');
const retirer = args.includes('--retirer');
const reinitialiser = args.flatMap((arg, i) => (args[i - 1] === '--reinitialiser' ? [arg] : []));
const staffEmailDomain = process.env.STAFF_EMAIL_DOMAIN || 'linagora.com';
const DOCKER = (process.env.KB_DOCKER ?? 'docker').split(' ');
const CHEMIN = 'twake-academy/comptes-clients';
const ESSAI = 'dist/clients-config/comptes-essai';

const clients = loadClients();
const comptes = comptesDepuisInvites(clients, readInvites, staffEmailDomain);
const enregistre = essai ? undefined : await lireBao();
const existants = lireHtpasswd(enregistre?.htpasswd ?? '');
const plan = planifier(comptes, existants, reinitialiser);
// Deux contrôles avant la moindre écriture (mots de passe, OpenBao) : fichiers d'invités présents, retraits confirmés.
try {
	controlerFichiersInvites(clients, lireTableNginx(enregistre?.['nginx-comptes'] ?? ''), (id) => existsSync(join('clients', id, 'invites.local.yml')));
	controlerRetraits(plan, retirer);
} catch (error) {
	console.error(`comptes-clients : ${error.message}`);
	process.exit(1);
}

const empreintes = new Map(plan.aGarder.map((compte) => [compte.identifiant, existants.get(compte.identifiant)]));
if (essai) mkdirSync(ESSAI, { recursive: true });
for (const compte of plan.aCreer) {
	const motDePasse = nouveauMotDePasse();
	empreintes.set(compte.identifiant, bcrypt(compte.identifiant, motDePasse));
	const fichier = essai ? join(ESSAI, 'mots-de-passe.txt') : join('clients', compte.client, 'mots-de-passe.local.txt');
	appendFileSync(fichier, `${compte.nom}\t${compte.identifiant}\t${motDePasse}\n`, { mode: 0o600 });
}

const contenu = { htpasswd: htpasswd(empreintes), 'nginx-comptes': tableNginx(comptes) };
if (essai) {
	writeFileSync(join(ESSAI, 'htpasswd'), contenu.htpasswd);
	writeFileSync(join(ESSAI, 'comptes.conf'), contenu['nginx-comptes']);
} else {
	await ecrireBao(contenu);
}
console.log(
	`Comptes clients : ${plan.aCreer.length} créé(s) ou réinitialisé(s), ${plan.aGarder.length} gardé(s), ${plan.retires.length} retiré(s)` +
		(plan.aCreer.length ? ` ; mots de passe dans ${essai ? ESSAI : 'clients/<id>/mots-de-passe.local.txt'}.` : '.')
);

/** Empreinte bcrypt (coût 10) par `htpasswd -niBC 10`, mot de passe sur l'entrée standard. */
function bcrypt(identifiant, motDePasse) {
	const r = spawnSync(DOCKER[0], [...DOCKER.slice(1), 'run', '--rm', '-i', 'httpd:2.4-alpine', 'htpasswd', '-niBC', '10', identifiant], {
		input: `${motDePasse}\n`,
		encoding: 'utf8',
	});
	const ligne = (r.stdout ?? '').trim();
	if (r.status !== 0 || !ligne.startsWith(`${identifiant}:$2`)) {
		console.error('comptes-clients : chiffrement bcrypt impossible (Docker et l’image httpd:2.4-alpine sont nécessaires).');
		process.exit(1);
	}
	return ligne.slice(identifiant.length + 1);
}

async function bao(method, body) {
	const { KB_BAO_TOKEN: token, KB_BAO_ADDR: addr, KB_BAO_NAMESPACE: ns } = process.env;
	if (!token || !addr || !ns) {
		console.error('comptes-clients : KB_BAO_TOKEN, KB_BAO_ADDR et KB_BAO_NAMESPACE manquants (lancez scripts/deploy-k8s.sh comptes).');
		process.exit(1);
	}
	return fetch(`${addr}/v1/secret/data/${CHEMIN}`, {
		method,
		headers: { 'X-Vault-Token': token, 'X-Vault-Namespace': ns, 'Content-Type': 'application/json' },
		body: body ? JSON.stringify(body) : undefined,
	});
}

async function lireBao() {
	const reponse = await bao('GET');
	if (reponse.status === 404) return undefined;
	if (!reponse.ok) throw new Error(`OpenBao : lecture de ${CHEMIN} impossible (${reponse.status}).`);
	return (await reponse.json()).data.data;
}

async function ecrireBao(donnees) {
	const reponse = await bao('POST', { data: donnees });
	if (!reponse.ok) throw new Error(`OpenBao : écriture de ${CHEMIN} impossible (${reponse.status}).`);
}
