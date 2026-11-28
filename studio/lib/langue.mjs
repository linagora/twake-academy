// Langue du compte Twake : Mail suit la langue réglée dans les paramètres Twake, pas celle du navigateur.
// Le tournage anglais bascule le compte en anglais, puis le ramène au français (accord de Michel).
// La liste des langues est un composant en texte simple (pas de rôle « option ») : on clique sur les libellés.
//
// Garde-fou de la langue de l'interface : avant le premier geste d'une prise, avant chaque capture et autour de chaque
// séquence filmée, le studio vérifie que l'application affiche la langue de la prise (attribut lang de la page, ou
// libellés témoins déclarés par application ci-dessous). Une prise française filmée sur un compte resté en anglais est
// ainsi arrêtée avant toute image.
import { ensureSession, naviguer, RECONNEXION } from './browser.mjs';
import { decrire, LANGUES, localiserCible } from './cible.mjs';

// Compte de démo : la page des paramètres peut tomber sur le SSO, reconnecté par ensureSession. Compte de Michel : inchangé.
const ouvrir = async (page, url, reconnexion) => {
	await naviguer(page, url);
	if (reconnexion) await ensureSession(page, url, { reconnexion });
};

/** Langue du compte, réglée dans les paramètres Twake (adresse écrite pour l'instance de Michel, à adapter au compte). */
export const LANGUE_COMPTE = { url: 'https://mmaudet-settings.twake.linagora.com/#/profile', libelles: { fr: 'Français', en: 'English' } };

export const NOMS_LANGUES = { fr: 'français', en: 'anglais' };
const nomLangue = (l) => NOMS_LANGUES[l] ?? `« ${l} »`;

export async function changerLangue(page, { url, libelles, de, vers, timeout = 15000, reconnexion = RECONNEXION }) {
	await ouvrir(page, url, reconnexion);
	const actuelle = page.getByText(libelles[de], { exact: true }).first();
	const voulue = page.getByText(libelles[vers], { exact: true }).first();
	await actuelle.or(voulue).waitFor({ state: 'visible', timeout });
	if (await voulue.isVisible()) return; // déjà dans la langue voulue (bascule précédente qui n'a pas pris)
	await actuelle.click();
	await page.getByText(libelles[vers], { exact: true }).last().click({ timeout });
	await page.waitForTimeout(1500); // enregistrement côté serveur, puis rechargement de la page
	await ouvrir(page, url, reconnexion);
	try {
		await page.getByText(libelles[vers], { exact: true }).first().waitFor({ state: 'visible', timeout });
	} catch {
		throw new Error(`La langue du compte n'est pas passée à « ${libelles[vers]} » (${url}).`);
	}
}

/** Langue du compte lue dans ses paramètres, sans rien changer : 'fr', 'en', ou null si aucun libellé connu n'apparaît. */
export async function lireLangueCompte(page, { url, libelles, timeout = 60000, reconnexion = RECONNEXION }) {
	await ouvrir(page, url, reconnexion);
	const libelle = (l) => page.getByText(libelles[l], { exact: true }).first();
	await libelle('fr').or(libelle('en')).first().waitFor({ state: 'visible', timeout }).catch(() => {});
	for (const l of LANGUES) if (await libelle(l).isVisible().catch(() => false)) return l;
	return null;
}

const bouton = (fr, en) => ({ fr: { role: 'button', name: fr }, en: { role: 'button', name: en } });
const lien = (fr, en) => ({ fr: { role: 'link', name: fr }, en: { role: 'link', name: en } });
const instance = (app) => new RegExp(`^[a-z0-9]+-${app}\\.twake\\.linagora\\.com$`);

/**
 * Indices de langue par application, reconnue à l'hôte de la page ou du cadre (les applications de la coquille Twake,
 * comme Visio, Docs ou Grist, s'affichent dans un cadre). lang : l'attribut lang du document suit la langue affichée.
 * temoins : libellés propres à chaque langue, cherchés à l'écran ; un témoin visible l'emporte sur l'attribut lang. Un
 * côté peut manquer (libellé jamais relevé dans cette langue). propre : l'application a sa propre langue, que la langue
 * du compte ne change pas ; le texte dit où la régler.
 * Relevés du 2026-11-28 sur le compte de démo : compte et navigateur en français, en anglais, puis compte en anglais et
 * navigateur en français (cas d'un compte resté en anglais après une série anglaise).
 */
export const LANGUES_APPLICATIONS = [
	{ nom: 'Twake Mail', hote: /^mail-ng\.linagora\.com$/, lang: true, temoins: [bouton('Rédiger', 'Compose'), bouton('Recherche avancée', 'Advanced search'), bouton('Paramètres', 'Settings')] },
	{ nom: 'Twake Drive', hote: instance('drive'), lang: true, temoins: [bouton('Créer', 'Create'), lien('Mon Drive', 'My Drive'), lien('Récents', 'Recents'), lien('Partages', 'Sharings')] },
	{ nom: 'Twake Calendar', hote: /^calendar-ng\.linagora\.com$/, lang: true, temoins: [bouton('Créer un nouvel événement', 'Create a new event'), bouton('Mois précédent', 'Previous month'), bouton('Mois suivant', 'Next month')] },
	{ nom: 'Twake Contacts', hote: /^contacts\.linagora\.com$/, lang: true, temoins: [bouton("Nouveau carnet d'adresses", 'New address book'), { fr: { role: 'tab', name: 'Partagé avec moi' }, en: { role: 'tab', name: 'Shared with me' } }] },
	// Space suit la langue du navigateur, pas celle du compte.
	{ nom: 'Twake Space', hote: /^space\.linagora\.com$/, lang: true, temoins: [bouton('Créer un espace', 'Create a space'), lien('Tous les espaces', 'All shared spaces')] },
	{ nom: 'Twake Chat', hote: /^chat-ng\.linagora\.com$/, lang: true, temoins: [bouton('Nouvelle conversation', 'New conversation'), bouton('Parcourir les groupes publics', 'Browse public groups')] },
	{ nom: 'Twake Visio (coquille)', hote: instance('visio'), lang: true, temoins: [bouton('Profil', 'Profile')] },
	{ nom: 'Twake Visio', hote: /^meet\.linagora\.com$/, lang: true, propre: "Visio › réunion › Plus d'options › Paramètres › Général › Langue de l'application", temoins: [bouton('Créer une réunion', 'Create a meeting')] },
	{ nom: 'Twake AI', hote: instance('assistant'), lang: true, temoins: [bouton('Nouveau chat', 'New chat'), bouton('Basculer la barre latérale', 'Toggle sidebar')] },
	{ nom: 'Docs (coquille)', hote: instance('docs'), lang: true, temoins: [] },
	// Le cadre de Docs n'a pas d'attribut lang : seuls les témoins comptent.
	{ nom: 'Docs', hote: /^docs\.linagora\.com$/, lang: false, propre: 'profil de Docs (API /users/me : « fr-fr » ou « en-us »)', temoins: [bouton('Nouveau doc', 'New doc'), bouton('Partager', 'Share')] },
	{ nom: 'Grist (coquille)', hote: instance('grist'), lang: true, temoins: [] },
	// Grist suit la langue du navigateur ; certains libellés restent en anglais dans l'interface française.
	{ nom: 'Grist', hote: /^grist\.linagora\.com$/, lang: false, temoins: [lien('Tous les documents', 'All documents'), lien('Corbeille', 'Trash'), lien("Centre d'aide", 'Help Center'), bouton('Ajouter', 'Add new')] },
	// Greenlight (portail BigBlueButton) n'a pas d'attribut lang : seuls les témoins comptent. Ses libellés suivent la langue
	// du profil Greenlight ; ceux de la réunion (client HTML5, même hôte) suivent la même langue. Libellés français relevés
	// le 2026-11-28 (profil en « Français »), anglais en « English ».
	{
		nom: 'BigBlueButton',
		hote: /^bbb\.linagora\.com$/,
		lang: false,
		propre: 'profil Greenlight › Langue',
		temoins: [
			{ fr: { role: 'tab', name: 'Salles' }, en: { role: 'tab', name: 'Rooms' } },
			{ fr: { role: 'tab', name: 'Enregistrements' }, en: { role: 'tab', name: 'Recordings' } },
			bouton('+ Nouvelle salle', '+ New Room'),
			bouton('Commencer la réunion', 'Start Meeting'),
			bouton('Gérer les utilisateurs', 'Manage users'),
			bouton('Envoyer le message', 'Send message'),
		],
	},
	{ nom: 'Twake Notes', hote: instance('notes'), lang: true, temoins: [bouton('Ajouter une note', 'Add a note')] },
	{ nom: 'Paramètres Twake', hote: instance('settings'), lang: true, temoins: [lien('Profil', 'Profile'), lien('Apparence', 'Appearance')] },
];

const hoteDe = (url) => {
	try {
		return new URL(url).host;
	} catch {
		return '';
	}
};

/** Application reconnue à son hôte, ou null (adresse inconnue : rien à juger). */
export const applicationDe = (hote, applications = LANGUES_APPLICATIONS) => applications.find((a) => a.hote.test(hote)) ?? null;

/** « fr-FR » → « fr » ; null si l'attribut est vide. */
export function normaliserLang(lang) {
	const l = String(lang ?? '').trim().toLowerCase().split(/[-_]/)[0];
	return l || null;
}

/**
 * Langue affichée par un cadre, d'après ses indices : { langue, indices } (langue null si rien ne tranche).
 * Un témoin visible d'une seule langue l'emporte ; sinon l'attribut lang, s'il suit la langue affichée.
 */
export function jugerCadre({ lang, langFiable = true, temoins = { fr: [], en: [] } }) {
	const vus = LANGUES.filter((l) => temoins[l]?.length);
	const attribut = langFiable ? normaliserLang(lang) : null;
	const indices = [...vus.map((l) => `témoin ${temoins[l][0]}`), ...(attribut ? [`attribut lang « ${lang} »`] : [])];
	if (vus.length === 1) return { langue: vus[0], indices, parTemoin: true };
	return { langue: attribut, indices: attribut ? indices : [vus.length ? 'témoins des deux langues' : 'aucun indice'], parTemoin: false };
}

/**
 * Jugement de la page : ok true (la langue voulue partout où un indice tranche), false (écarts), null (aucun indice :
 * langue non vérifiable). Chaque cadre jugé garde son application, ses indices et sa note « propre ».
 */
export function jugerLangue(cadres, voulue) {
	const juges = cadres.map((c) => ({ ...c, ...jugerCadre(c) })).filter((c) => c.langue);
	const ecarts = juges.filter((c) => c.langue !== voulue);
	return { ok: ecarts.length ? false : juges.length ? true : null, voulue, juges, ecarts };
}

/** Résumé d'un jugement pour le journal : « Twake Mail : français (témoin button « Rédiger », attribut lang « fr ») ». */
export const resumerLangue = (jugement) =>
	jugement.ok === null ? 'non vérifiable (ni attribut lang, ni témoin à l’écran)' : jugement.juges.map((c) => `${c.application} : ${nomLangue(c.langue)} (${c.indices.join(', ')})`).join(' ; ');

/** Témoins d'une application, plus ceux du scénario (langue_temoins), cherchés dans chaque cadre. */
export async function observerLangue(page, { applications = LANGUES_APPLICATIONS, temoins = [] } = {}) {
	const cadres = [];
	for (const cadre of page.frames()) {
		const hote = hoteDe(cadre.url());
		const application = applicationDe(hote, applications);
		if (!application && !temoins.length) continue;
		const vus = { fr: [], en: [] };
		for (const t of [...(application?.temoins ?? []), ...temoins])
			for (const l of LANGUES) {
				if (!t[l]) continue;
				const visible = await localiserCible(cadre, t[l]).filter({ visible: true }).first().isVisible().catch(() => false);
				if (visible) vus[l].push(decrire(t[l]));
			}
		const lang = application?.lang ? await cadre.evaluate(() => document.documentElement.lang).catch(() => '') : '';
		cadres.push({ hote, application: application?.nom || hote || 'page', propre: application?.propre, lang, langFiable: Boolean(application?.lang), temoins: vus, temoinsDeclares: (application?.temoins.length ?? 0) + temoins.length });
	}
	return cadres;
}

export class LangueIncorrecte extends Error {
	constructor(jugement, { moment, apresRemise = false } = {}) {
		const details = jugement.ecarts.map((c) => `${c.application} affiche ${nomLangue(c.langue)} (${c.indices.join(', ')})${c.propre ? ` — langue propre à l'application, à régler à la main : ${c.propre}` : ''}`);
		super(`LANGUE DE L'INTERFACE : prise en ${nomLangue(jugement.voulue)}${moment ? `, ${moment}` : ''}, mais ${details.join(' ; ')}${apresRemise ? ', même après la remise de la langue du compte' : ''}. Prise arrêtée.`);
		this.jugement = jugement;
	}
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Vérifie que la page affiche la langue `voulue`. Le verdict doit tenir sur deux relevés de suite (une page qui se
 * charge porte parfois un attribut lang provisoire) ; pendant `attenteTemoin` ms, un verdict tiré du seul attribut lang
 * attend encore qu'un témoin de l'application s'affiche. LangueIncorrecte si la page affiche une autre langue ; sinon
 * le jugement (ok null : aucun indice pendant `attente`, langue non vérifiable).
 */
export async function verifierLangue(page, { voulue, attente = 10000, attenteTemoin = 0, pause = 750, temoins = [], applications, moment } = {}) {
	const debut = Date.now();
	const fin = debut + attente;
	let precedent;
	for (;;) {
		const cadres = await observerLangue(page, { applications, temoins });
		const jugement = jugerLangue(cadres, voulue);
		// Aucune application connue ni témoin déclaré : attendre n'y changerait rien.
		const fini = Date.now() > fin || !cadres.length;
		const sur = jugement.juges.every((c) => c.parTemoin || !c.temoinsDeclares) || Date.now() > debut + attenteTemoin;
		if ((jugement.ok !== null && jugement.ok === precedent && sur) || fini) {
			if (jugement.ok === false) throw new LangueIncorrecte(jugement, { moment });
			return jugement;
		}
		precedent = jugement.ok;
		await sleep(pause);
	}
}

const autre = (l) => LANGUES.find((x) => x !== l);

/**
 * Avant le premier geste : vérifie la langue de l'interface ; si elle n'est pas la bonne, remet la langue du compte
 * (sauf si seule une application à langue propre est en cause), recharge l'adresse, revérifie. LangueIncorrecte si
 * l'écart persiste. Rend { change } (la langue du compte a été changée : à remettre en français en fin de prise si la
 * prise n'est pas française) et le jugement.
 */
export async function garantirLangue(page, { voulue, url, langueCompte, temoins = [], applications, attente = 30000, log = console.log }) {
	try {
		return { change: false, jugement: await verifierLangue(page, { voulue, attente, attenteTemoin: 8000, temoins, applications, moment: 'avant le premier geste' }) };
	} catch (error) {
		if (!(error instanceof LangueIncorrecte) || error.jugement.ecarts.every((c) => c.propre)) throw error;
		log(`${error.message.replace(/\. Prise arrêtée\.$/, '')} : langue du compte remise en ${nomLangue(voulue)}, puis nouvelle vérification.`);
	}
	await changerLangue(page, { ...langueCompte, de: autre(voulue), vers: voulue, timeout: 60000 });
	await naviguer(page, url);
	await ensureSession(page, url);
	try {
		return { change: true, jugement: await verifierLangue(page, { voulue, attente, attenteTemoin: 8000, temoins, applications, moment: 'avant le premier geste' }) };
	} catch (error) {
		if (error instanceof LangueIncorrecte) throw new LangueIncorrecte(error.jugement, { moment: 'avant le premier geste', apresRemise: true });
		throw error;
	}
}
