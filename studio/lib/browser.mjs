// Chromium à profil persistant (la session SSO de Michel y reste) affiché sur l'écran virtuel.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { DISPLAY, PROFILE_DIR, SCREEN, SESSION_FILE } from './config.mjs';
import { displayEnv } from './display.mjs';

export class SessionExpiree extends Error {
	constructor(url) {
		super(`Session expirée : la page a été redirigée vers ${url}. Relancez « npm run login » et reconnectez-vous.`);
	}
}

export async function openBrowser({ url, mode, locale = 'fr', display = DISPLAY, profileDir = PROFILE_DIR, sessionFile = SESSION_FILE, initScript }) {
	const lang = locale === 'en' ? 'en-US' : 'fr-FR';
	const args = ['--window-position=0,0', `--window-size=${SCREEN.width + 1},${SCREEN.height + 1}`, `--lang=${lang}`, '--no-first-run', '--disable-session-crashed-bubble'];
	if (mode === 'tournage') args.push('--kiosk');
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
		env: displayEnv(display),
	});
	if (existsSync(sessionFile)) await context.addCookies(JSON.parse(await readFile(sessionFile, 'utf8')));
	if (initScript) await context.addInitScript(initScript);
	const page = context.pages()[0] ?? (await context.newPage());
	await page.goto(url, { waitUntil: 'domcontentloaded' });
	return { context, page };
}

/** Garde les cookies de session (SSO) que Chromium efface à la fermeture ; le profil garde les autres. */
export async function saveSession(context, sessionFile = SESSION_FILE) {
	const { cookies } = await context.storageState();
	await writeFile(sessionFile, JSON.stringify(cookies.filter((c) => c.expires === -1)), { mode: 0o600 });
}

/** Vérifie que l'application est restée sur son hôte (sinon : redirection vers le SSO). */
export async function ensureSession(page, url, { timeout = 15000 } = {}) {
	await page.waitForLoadState('networkidle', { timeout }).catch(() => {});
	if (new URL(page.url()).host !== new URL(url).host) throw new SessionExpiree(page.url());
}
