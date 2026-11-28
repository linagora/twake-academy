// studio/lib/youtube.mjs
// Client minimal de la YouTube Data API v3 (OAuth « application de bureau », PKCE, sans dépendance).
// Secrets dans ~/.config/twake-academy-studio : youtube-client.json (client OAuth), youtube-token.json (jeton de
// rafraîchissement), youtube-connexion.json (état d'une connexion en cours). Jamais affichés.
import { createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SECRETS_DIR } from './config.mjs';

export const PORTEE = 'https://www.googleapis.com/auth/youtube.force-ssl';
export const RETOUR = 'http://127.0.0.1:8765/oauth';
const API = 'https://www.googleapis.com/youtube/v3';
const ENVOI = 'https://www.googleapis.com/upload/youtube/v3';
const fichier = (nom) => join(SECRETS_DIR, nom);

const base64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function defiPkce() {
	const verificateur = base64url(randomBytes(48));
	return { verificateur, defi: base64url(createHash('sha256').update(verificateur).digest()) };
}

export function adresseConnexion({ clientId, etat, defi }) {
	const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
	url.search = new URLSearchParams({
		client_id: clientId,
		redirect_uri: RETOUR,
		response_type: 'code',
		scope: PORTEE,
		access_type: 'offline',
		prompt: 'consent',
		code_challenge: defi,
		code_challenge_method: 'S256',
		state: etat,
	}).toString();
	return url.toString();
}

/** Code d'autorisation lu dans l'adresse de retour que la personne a copiée (la page ne se charge pas). */
export function codeDepuisRetour(adresse, etatAttendu) {
	const p = new URL(adresse.trim()).searchParams;
	if (p.get('error')) throw new Error(`Connexion refusée : ${p.get('error')}`);
	if (p.get('state') !== etatAttendu) throw new Error('Adresse de retour d’une autre connexion (état différent) : relancez « npm run youtube -- login ».');
	const code = p.get('code');
	if (!code) throw new Error('Adresse de retour sans code.');
	return code;
}

async function client() {
	const json = JSON.parse(await readFile(fichier('youtube-client.json'), 'utf8'));
	const c = json.installed ?? json.web;
	if (!c?.client_id) throw new Error('youtube-client.json : client OAuth « application de bureau » attendu');
	return { clientId: c.client_id, secret: c.client_secret, jetonUri: c.token_uri ?? 'https://oauth2.googleapis.com/token' };
}

/** Étape 1 : adresse à ouvrir ; l'état et le vérificateur PKCE sont gardés dans le dossier des secrets. */
export async function commencerConnexion() {
	const { clientId } = await client();
	const etat = base64url(randomBytes(16));
	const { verificateur, defi } = defiPkce();
	await writeFile(fichier('youtube-connexion.json'), JSON.stringify({ etat, verificateur }), { mode: 0o600 });
	return adresseConnexion({ clientId, etat, defi });
}

/** Étape 2 : échange du code contre un jeton de rafraîchissement. */
export async function terminerConnexion(adresseRetour) {
	const { clientId, secret, jetonUri } = await client();
	const { etat, verificateur } = JSON.parse(await readFile(fichier('youtube-connexion.json'), 'utf8'));
	const code = codeDepuisRetour(adresseRetour, etat);
	const res = await fetch(jetonUri, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({ code, client_id: clientId, client_secret: secret, redirect_uri: RETOUR, grant_type: 'authorization_code', code_verifier: verificateur }),
	});
	const json = await res.json();
	if (!res.ok || !json.refresh_token) throw new Error(`Échange du code refusé : ${json.error ?? res.status} ${json.error_description ?? ''}`);
	await writeFile(fichier('youtube-token.json'), JSON.stringify({ refresh_token: json.refresh_token }), { mode: 0o600 });
	await writeFile(fichier('youtube-connexion.json'), '{}', { mode: 0o600 });
}

let cache;
async function jeton() {
	if (cache && cache.expire > Date.now() + 60_000) return cache.valeur;
	const { clientId, secret, jetonUri } = await client();
	const { refresh_token } = JSON.parse(await readFile(fichier('youtube-token.json'), 'utf8'));
	const res = await fetch(jetonUri, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({ client_id: clientId, client_secret: secret, refresh_token, grant_type: 'refresh_token' }),
	});
	const json = await res.json();
	if (!res.ok) throw new Error(`Jeton YouTube refusé (${json.error ?? res.status}) : relancez « npm run youtube -- login ».`);
	cache = { valeur: json.access_token, expire: Date.now() + json.expires_in * 1000 };
	return cache.valeur;
}

/** Appel JSON à l'API (GET, POST, PUT). */
export async function api(chemin, { methode = 'GET', corps, parametres = {} } = {}) {
	const url = new URL(`${API}/${chemin}`);
	for (const [k, v] of Object.entries(parametres)) url.searchParams.set(k, v);
	const res = await fetch(url, {
		method: methode,
		headers: { Authorization: `Bearer ${await jeton()}`, ...(corps ? { 'Content-Type': 'application/json' } : {}) },
		body: corps ? JSON.stringify(corps) : undefined,
	});
	const texte = await res.text();
	if (!res.ok) throw new Error(`YouTube ${methode} ${chemin} : HTTP ${res.status} ${texte.slice(0, 300)}`);
	return texte ? JSON.parse(texte) : {};
}

/** Envoi d'un fichier (sous-titres, miniature) avec métadonnées éventuelles (multipart). */
export async function envoyer(chemin, { parametres = {}, metadonnees, contenu, type }) {
	const url = new URL(`${ENVOI}/${chemin}`);
	for (const [k, v] of Object.entries({ ...parametres, uploadType: metadonnees ? 'multipart' : 'media' })) url.searchParams.set(k, v);
	let corps = contenu;
	let entete = type;
	if (metadonnees) {
		const borne = `twake${randomBytes(8).toString('hex')}`;
		corps = Buffer.concat([
			Buffer.from(`--${borne}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadonnees)}\r\n--${borne}\r\nContent-Type: ${type}\r\n\r\n`),
			contenu,
			Buffer.from(`\r\n--${borne}--`),
		]);
		entete = `multipart/related; boundary=${borne}`;
	}
	const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${await jeton()}`, 'Content-Type': entete }, body: corps });
	const texte = await res.text();
	if (!res.ok) throw new Error(`YouTube envoi ${chemin} : HTTP ${res.status} ${texte.slice(0, 300)}`);
	return texte ? JSON.parse(texte) : {};
}

const SITE = 'https://twake-academy.twake.app';
const PRODUITS = { mail: 'Twake Mail', contacts: 'Twake Contacts', drive: 'Twake Drive', agenda: 'Twake Calendar', chat: 'Twake Chat', visio: 'Twake Visio', space: 'Twake Space', bureautique: 'OnlyOffice', ia: 'Twake AI', docs: 'Docs', grist: 'Grist', mcp: { fr: 'MCP Twake.ai', en: 'Twake.ai MCP' }, bigbluebutton: 'BigBlueButton', notes: 'Twake Notes' };
// Nom par langue quand le site en a deux (src/data/modules.ts, « product »).
const produitDe = (id, langue) => {
	const p = PRODUITS[id.split('/')[0]] ?? 'Twake.ai';
	return typeof p === 'string' ? p : p[langue];
};

/** Playlist d'une vidéo : une par module et par langue. */
export function playlistDe(id, langue) {
	const produit = produitDe(id, langue);
	return langue === 'fr'
		? { title: `${produit} — Tutoriels`, description: `Les tutoriels vidéo de ${produit}, pas à pas. Tous les guides : ${SITE}/fr/` }
		: { title: `${produit} — Tutorials`, description: `Step-by-step video tutorials for ${produit}. All guides: ${SITE}/en/` };
}

/** Titre, description et mots-clés d'une vidéo, depuis son scénario (localisé). */
export function metadonneesVideo(scenario, langue) {
	const produit = produitDe(scenario.id, langue);
	const etapes = scenario.etapes.filter((e) => !e.suite).map((e, i) => `${i + 1}. ${e.titre}`).join('\n');
	const fr = langue === 'fr';
	// Vidéo « Premiers pas » d'un module : son titre nomme déjà le produit, et elle renvoie à la page du module.
	const premiersPas = scenario.id.endsWith('/premiers-pas');
	// Vidéo affichée sur la page du module (démonstration) : même renvoi que les « Premiers pas ».
	const pageModule = premiersPas || /\/modules\/[^/]+\/$/.test(scenario.page);
	// Présentation de toute la suite (service à la place d'un module) : titre seul, renvoi à l'accueil, sommaire.
	if (scenario.service) {
		return {
			title: scenario.titre,
			description: [
				scenario.resume,
				fr ? `Démos vidéo, guides et fiches pratiques de chaque module : ${SITE}${scenario.page}` : `Video demos, guides and how-tos for every module: ${SITE}${scenario.page}`,
				(fr ? 'Au sommaire :\n' : 'Contents:\n') + scenario.etapes.map((e) => `• ${e.titre}`).join('\n'),
				fr ? 'Twake.ai, la suite collaborative souveraine et open source de LINAGORA.' : "Twake.ai, LINAGORA's sovereign, open source collaborative suite.",
			].filter(Boolean).join('\n\n'),
			tags: ['Twake.ai', 'LINAGORA', fr ? 'suite collaborative souveraine' : 'sovereign collaborative suite', 'open source'],
		};
	}
	return {
		title: premiersPas ? scenario.titre : `${scenario.titre} · ${produit}`,
		description: [
			scenario.resume ?? (premiersPas
				? scenario.animation
					? fr ? `Découvrez ${produit} en une minute, en schémas animés.` : `Discover ${produit} in one minute, with animated diagrams.`
					: fr ? `Découvrez ${produit} en une minute : les principaux écrans et les gestes essentiels.` : `Discover ${produit} in one minute: the main screens and the essential actions.`
				: fr ? `${scenario.titre} dans ${produit}, pas à pas.` : `${scenario.titre} in ${produit}, step by step.`),
			pageModule
				? fr ? `Démos vidéo, guides et fiches pratiques de ${produit} : ${SITE}${scenario.page}` : `Video demos, guides and how-tos for ${produit}: ${SITE}${scenario.page}`
				: fr ? `Le guide complet, avec les captures : ${SITE}${scenario.page}` : `The full guide, with screenshots: ${SITE}${scenario.page}`,
			(fr ? 'Les étapes :\n' : 'Steps:\n') + etapes,
			fr ? `Twake.ai, la suite collaborative souveraine et open source de LINAGORA : ${SITE}/fr/` : `Twake.ai, LINAGORA's sovereign, open source collaborative suite: ${SITE}/en/`,
		].join('\n\n'),
		tags: ['Twake.ai', produit, 'LINAGORA', fr ? 'tutoriel' : 'tutorial'],
	};
}
