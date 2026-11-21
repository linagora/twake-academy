// Chromium à profil persistant (la session SSO de Michel y reste) affiché sur l'écran virtuel.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { DISPLAY, PROFILE_DIR, SCREEN, SESSION_FILE } from './config.mjs';
import { displayEnv } from './display.mjs';

export class SessionExpiree extends Error {
	constructor(url) {
		super(`Session expirée : la page a été redirigée vers ${url}. Relancez « npm run login » et reconnectez-vous.`);
	}
}

/** Les bulles de Chromium (« Traduire cette page ? », suggestions de saisie) apparaîtraient dans les captures et les vidéos. */
async function couperBulles(profileDir) {
	const fichier = join(profileDir, 'Default', 'Preferences');
	const prefs = existsSync(fichier) ? JSON.parse(await readFile(fichier, 'utf8')) : {};
	prefs.translate = { ...prefs.translate, enabled: false };
	prefs.autofill = { ...prefs.autofill, profile_enabled: false };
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

/** Vérifie que l'application est restée sur son hôte (sinon : redirection vers le SSO). */
export async function ensureSession(page, url, { timeout = 15000, essais = 3, pause = 1000 } = {}) {
	await page.waitForLoadState('networkidle', { timeout }).catch(() => {});
	// Page d'erreur de Chromium (navigation coupée par un changement de réseau) : ce n'est pas la session.
	for (let i = 0; i < essais && page.url().startsWith('chrome-error://'); i++) {
		await new Promise((r) => setTimeout(r, pause));
		await naviguer(page, url, { pause }).catch(() => {});
		await page.waitForLoadState('networkidle', { timeout }).catch(() => {});
	}
	if (new URL(page.url()).host !== new URL(url).host) throw new SessionExpiree(page.url());
}
