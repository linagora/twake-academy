// Chromium à profil persistant (la session SSO du compte y reste) affiché sur l'écran virtuel.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { COMPTE, DISPLAY, IDENTIFIANTS_FILE, PROFILE_DIR, SCREEN, SESSION_FILE } from './config.mjs';
import { displayEnv } from './display.mjs';

// Adresse sans sa requête : un retour OIDC y porte un code d'autorisation, qui ne doit pas s'afficher.
const sansRequete = (url) => String(url).split('?')[0];

export class SessionExpiree extends Error {
	constructor(url, detail) {
		super(detail ? `Session expirée (${sansRequete(url)}) : ${detail}` : `Session expirée : la page a été redirigée vers ${sansRequete(url)}. Relancez « npm run login » et reconnectez-vous.`);
	}
}

/** Formulaire de connexion de LINAGORA (LemonLDAP) : les applications y renvoient quand la session a expiré. */
export const HOTE_SSO = 'sso.linagora.com';
const hote = (url) => {
	try {
		return new URL(url).host;
	} catch {
		return '';
	}
};
export const surLeSso = (url) => hote(url) === HOTE_SSO;
/** Page « Continue to your account » de Synapse, entre le SSO et Twake Chat (chat-ng) : à chaque connexion. */
export const surSynapse = (url) => hote(url) === 'matrix.linagora.com' && new URL(url).pathname.startsWith('/_synapse/client/');
/** Page du parcours de connexion (SSO, confirmation de Synapse) : la reconnexion automatique sait la passer. */
export const surLaConnexion = (url) => surLeSso(url) || surSynapse(url);

/**
 * Passe le parcours de connexion : remplit le formulaire du SSO (champs user et password), puis confirme la page de
 * Synapse si elle suit. Les identifiants ne s'affichent jamais : ils sont retirés des messages d'erreur (Playwright
 * y recopie parfois la commande et ses arguments).
 */
export async function seConnecter(page, { identifiant, mot_de_passe }, { timeout = 30000 } = {}) {
	if (!identifiant || !mot_de_passe) throw new Error('Identifiants du compte incomplets (identifiant, mot_de_passe).');
	const taire = (texte) => [identifiant, mot_de_passe].reduce((t, secret) => t.replaceAll(secret, '[secret]'), String(texte)).split('\n')[0];
	try {
		for (let etape = 0; etape < 4 && surLaConnexion(page.url()); etape++) {
			if (surLeSso(page.url())) {
				const utilisateur = page.locator('input[name="user"]');
				await utilisateur.waitFor({ state: 'visible', timeout });
				await utilisateur.fill(identifiant);
				const motDePasse = page.locator('input[name="password"]');
				await motDePasse.fill(mot_de_passe);
				await motDePasse.press('Enter');
				await page.waitForURL((u) => !surLeSso(u.href), { timeout, waitUntil: 'domcontentloaded' });
			} else {
				await page.getByRole('link', { name: 'Continue', exact: true }).click({ timeout });
				await page.waitForURL((u) => !surSynapse(u.href), { timeout, waitUntil: 'domcontentloaded' });
			}
		}
		if (surLaConnexion(page.url())) throw new Error(`toujours sur ${sansRequete(page.url())}`);
	} catch (error) {
		throw new Error(sansRequete(taire(error.message)));
	}
}

/** Identifiants du compte actif (compte de démo), lus à chaque fois et jamais gardés. */
export const lireIdentifiants = async () => JSON.parse(await readFile(IDENTIFIANTS_FILE, 'utf8'));

/** Reconnexion du compte actif, puis session enregistrée. */
async function reconnecterCompte(page) {
	await seConnecter(page, await lireIdentifiants());
	await saveSession(page.context());
}

/** Reconnexion automatique du compte actif quand une page tombe sur le SSO, ou null (compte de Michel : VNC). */
export const RECONNEXION = IDENTIFIANTS_FILE ? reconnecterCompte : null;

/** Les bulles de Chromium (« Traduire cette page ? », suggestions de saisie) apparaîtraient dans les captures et les vidéos. */
async function couperBulles(profileDir) {
	const fichier = join(profileDir, 'Default', 'Preferences');
	const prefs = existsSync(fichier) ? JSON.parse(await readFile(fichier, 'utf8')) : {};
	prefs.translate = { ...prefs.translate, enabled: false };
	prefs.autofill = { ...prefs.autofill, profile_enabled: false };
	// Correcteur orthographique coupé : ses soulignés rouges marqueraient le texte saisi pendant la prise (« Academy »).
	prefs.browser = { ...prefs.browser, enable_spellchecking: false };
	// Notifications refusées d'office : sans cela, Twake Space demande l'autorisation en cours de prise (bulle de
	// Chromium « … souhaite afficher les notifications », vue dans un film du 2026-11-28).
	prefs.profile = { ...prefs.profile, default_content_setting_values: { ...prefs.profile?.default_content_setting_values, notifications: 2 } };
	await mkdir(join(profileDir, 'Default'), { recursive: true });
	await writeFile(fichier, JSON.stringify(prefs));
}

export async function openBrowser({ url, mode, locale = 'fr', display = DISPLAY, profileDir = PROFILE_DIR, sessionFile = SESSION_FILE, initScript, argsExtra = [] }) {
	const lang = locale === 'en' ? 'en-US' : 'fr-FR';
	const args = ['--window-position=0,0', `--window-size=${SCREEN.width + 1},${SCREEN.height + 1}`, `--lang=${lang}`, '--no-first-run', '--disable-session-crashed-bubble'];
	if (mode === 'tournage') args.push('--kiosk');
	args.push(...argsExtra);
	await couperBulles(profileDir);
	const context = await chromium.launchPersistentContext(profileDir, {
		headless: false,
		viewport: null,
		locale: lang,
		args,
		ignoreDefaultArgs: ['--enable-automation'],
		// Playwright fermerait le navigateur au premier signal, avant que l'appelant ait pu enregistrer la session.
		handleSIGINT: false,
		handleSIGTERM: false,
		handleSIGHUP: false,
		// Sous Linux, Chromium prend la langue de son interface (dont le format des champs date et heure) dans LANGUAGE, pas dans --lang.
		env: { ...displayEnv(display), LANGUAGE: lang.replace('-', '_'), LANG: `${lang.replace('-', '_')}.UTF-8` },
	});
	if (existsSync(sessionFile)) await context.addCookies(JSON.parse(await readFile(sessionFile, 'utf8')));
	if (initScript) await context.addInitScript(initScript);
	const page = context.pages()[0] ?? (await context.newPage());
	// Adresse injoignable : on referme le navigateur, sinon il garde le verrou du profil.
	await naviguer(page, url).catch(async (error) => {
		await context.close();
		throw error;
	});
	return { context, page };
}

// Les conteneurs Docker de la machine changent ses adresses IPv6 (fe80::) toutes les 20 à 30 s : Chromium
// coupe alors les navigations en cours (ERR_NETWORK_CHANGED), pas les requêtes d'une page déjà ouverte.
const coupeeParLeReseau = (texte) => /ERR_NETWORK_CHANGED/.test(texte ?? '');

/** page.goto relancé tant que la navigation est coupée par un changement de réseau. */
export async function naviguer(page, url, { essais = 4, pause = 1000 } = {}) {
	for (let i = 1; ; i++) {
		try {
			return await page.goto(url, { waitUntil: 'domcontentloaded' });
		} catch (error) {
			if (i >= essais || !coupeeParLeReseau(error.message)) throw error;
			await new Promise((r) => setTimeout(r, pause));
		}
	}
}

/** Compte les requêtes coupées par un changement de réseau (une prise filmée pendant une coupure est à refaire). */
export function surveillerCoupures(page) {
	let nombre = 0;
	const ecouter = (request) => {
		if (coupeeParLeReseau(request.failure()?.errorText)) nombre++;
	};
	page.on('requestfailed', ecouter);
	return { nombre: () => nombre, arreter: () => page.off('requestfailed', ecouter) };
}

/** Garde les cookies de session (SSO) que Chromium efface à la fermeture ; le profil garde les autres. */
export async function saveSession(context, sessionFile = SESSION_FILE) {
	const { cookies } = await context.storageState();
	await writeFile(sessionFile, JSON.stringify(cookies.filter((c) => c.expires === -1)), { mode: 0o600 });
}

/**
 * Vérifie que l'application est restée sur son hôte (sinon : redirection vers le SSO). Pour un compte à reconnexion
 * automatique (compte de démo), une page tombée sur le SSO y est reconnectée ; SessionExpiree si cela échoue.
 */
export async function ensureSession(page, url, { timeout = 15000, essais = 3, pause = 1000, reconnexion = RECONNEXION } = {}) {
	await page.waitForLoadState('networkidle', { timeout }).catch(() => {});
	// Page d'erreur de Chromium (navigation coupée par un changement de réseau) : ce n'est pas la session.
	for (let i = 0; i < essais && page.url().startsWith('chrome-error://'); i++) {
		await new Promise((r) => setTimeout(r, pause));
		await naviguer(page, url, { pause }).catch(() => {});
		await page.waitForLoadState('networkidle', { timeout }).catch(() => {});
	}
	const voulu = new URL(url).host;
	if (hote(page.url()) === voulu) return;
	if (!reconnexion || !surLaConnexion(page.url())) throw new SessionExpiree(page.url());
	const depart = page.url();
	try {
		await reconnexion(page);
	} catch (error) {
		throw new SessionExpiree(depart, `reconnexion automatique du compte ${COMPTE.nom} impossible. ${error.message}`);
	}
	// Après le SSO, l'application peut passer par une page de retour (OIDC) avant d'arriver sur son hôte.
	await page.waitForURL((u) => u.host === voulu, { timeout }).catch(() => {});
	await page.waitForLoadState('networkidle', { timeout }).catch(() => {});
	if (hote(page.url()) !== voulu) throw new SessionExpiree(page.url(), `après la reconnexion automatique, la page n'est pas revenue sur ${voulu}.`);
}
