// Comptes clients : accès par identifiant et mot de passe (fichier htpasswd d'oauth2-proxy)
// — docs/superpowers/specs/2026-11-21-connexion-espaces-design.md § Comptes clients.
// Les messages citent le client et la position de la personne, jamais son nom ni son adresse.
import { randomBytes } from 'node:crypto';

const IDENTIFIANT = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const LONGUEUR_MAX = 200;

/** Comptes des personnes invitées : l'identifiant est l'adresse e-mail en minuscules. */
export function comptesDepuisInvites(clients, invitesOf, staffEmailDomain) {
	const comptes = [];
	const vus = new Map();
	const domaine = `@${staffEmailDomain.toLowerCase()}`;
	for (const client of clients) {
		for (const [index, personne] of invitesOf(client.id).entries()) {
			const identifiant = String(personne.email ?? '').trim().toLowerCase();
			const ou = `clients/${client.id}/invites.local.yml, personne n° ${index + 1}`;
			if (!IDENTIFIANT.test(identifiant)) throw new Error(`${ou} : adresse invalide.`);
			if (identifiant.length > LONGUEUR_MAX) throw new Error(`${ou} : adresse de plus de ${LONGUEUR_MAX} caractères.`);
			if (identifiant.endsWith(domaine)) {
				throw new Error(`${ou} : adresse du domaine collaborateurs ; un collaborateur se connecte par le SSO.`);
			}
			if (vus.has(identifiant)) throw new Error(`${ou} : adresse déjà utilisée chez ${vus.get(identifiant)} ; un compte n'ouvre qu'un espace.`);
			vus.set(identifiant, client.id);
			comptes.push({ client: client.id, identifiant, nom: personne.nom });
		}
	}
	return comptes;
}

/** Fichier htpasswd → identifiant → empreinte. */
export function lireHtpasswd(texte = '') {
	const map = new Map();
	for (const ligne of texte.split('\n')) {
		const propre = ligne.trim();
		if (!propre || propre.startsWith('#')) continue;
		const i = propre.indexOf(':');
		if (i > 0) map.set(propre.slice(0, i), propre.slice(i + 1));
	}
	return map;
}

/** Comptes à créer (nouveaux, ou d'un client à réinitialiser), à garder, et identifiants retirés. */
export function planifier(comptes, existants, reinitialiser = []) {
	const reset = (compte) => reinitialiser.includes(compte.client);
	return {
		aCreer: comptes.filter((compte) => !existants.has(compte.identifiant) || reset(compte)),
		aGarder: comptes.filter((compte) => existants.has(compte.identifiant) && !reset(compte)),
		retires: [...existants.keys()].filter((identifiant) => !comptes.some((compte) => compte.identifiant === identifiant)),
	};
}

/** Contenu du fichier htpasswd, trié. */
export function htpasswd(empreintes) {
	return [...empreintes.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, h]) => `${id}:${h}\n`).join('');
}

/** Lignes de la table nginx (`map $http_x_forwarded_user $kb_compte`), triées. */
export function tableNginx(comptes) {
	return [...comptes]
		.sort((a, b) => (a.identifiant < b.identifiant ? -1 : 1))
		.map((compte) => `"${compte.identifiant}" ${compte.client};\n`)
		.join('');
}

/** Mot de passe aléatoire de 20 caractères (base64url). */
export function nouveauMotDePasse() {
	return randomBytes(15).toString('base64url');
}

/** Table nginx (lignes `"identifiant" id-client;`) → identifiant → client. */
export function lireTableNginx(texte = '') {
	const map = new Map();
	for (const ligne of texte.split('\n')) {
		const trouve = /^"([^"]+)"\s+([a-z0-9-]+);\s*$/.exec(ligne.trim());
		if (trouve) map.set(trouve[1], trouve[2]);
	}
	return map;
}

/** Refuse de lancer sans le fichier d'invités d'un client qui a déjà des comptes (sinon tous seraient retirés). */
export function controlerFichiersInvites(clients, table, fichierExiste) {
	for (const client of clients) {
		const n = [...table.values()].filter((id) => id === client.id).length;
		if (n > 0 && !fichierExiste(client.id)) {
			throw new Error(
				`clients/${client.id}/invites.local.yml absent alors que ${n} compte(s) de ${client.id} existent dans OpenBao : lancez depuis la copie qui contient les fichiers d'invités.`
			);
		}
	}
}

/** Refuse de retirer des comptes sans confirmation explicite (--retirer). */
export function controlerRetraits(plan, retirer) {
	if (plan.retires.length > 0 && !retirer) {
		throw new Error(`${plan.retires.length} compte(s) à retirer (personnes absentes des fichiers d'invités) : relancez avec --retirer pour confirmer.`);
	}
}
