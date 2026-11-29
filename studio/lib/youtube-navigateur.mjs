// Navigateur de YouTube Studio sur athena : Google Chrome sur l'écran :97, profil à part où Michel est connecté à
// Google (npm run youtube-navigateur -- connexion). Partagé par la connexion et par les commandes qui pilotent
// YouTube Studio (npm run youtube-studio).
// Google Chrome, pas le Chromium de test de Playwright : la page de connexion de Google refuse un navigateur piloté
// par script (« Ce navigateur ou cette application ne sont peut-être pas sécurisés », 2026-11-29).
// Pas de port de débogage réseau : Playwright parle au navigateur par un tube, qu'aucun autre compte de la machine
// ne peut utiliser. Le profil vit dans le dossier des secrets (700).
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { SCREEN, SECRETS_DIR } from './config.mjs';
import { displayEnv } from './display.mjs';

export const YOUTUBE = {
	display: ':97',
	vnc: 5904,
	profil: join(SECRETS_DIR, 'profil-youtube-chrome'),
	chrome: '/usr/bin/google-chrome',
	studio: 'https://studio.youtube.com/',
	/** Verrou de toute commande qui ouvre ce navigateur (flock -w 3600 …). */
	verrou: join(homedir(), '.cache', 'twake-academy-youtube.lock'),
};

/** Chaîne officielle @twakeai : la seule sur laquelle les scripts écrivent. */
export const CHAINE = { id: 'UCYO9DtLK0SN7tgs1ugnTf6A', nom: 'Twake AI' };

// Même stockage des mots de passe et des cookies que Playwright (--password-store=basic) : sinon Chrome chiffrerait les
// cookies de la connexion avec une autre clé, et le profil rouvert par les scripts ne serait pas connecté.
export const ARGS = ['--window-position=0,0', `--window-size=${SCREEN.width},${SCREEN.height}`, '--lang=fr-FR', '--no-first-run', '--disable-session-crashed-bubble', '--password-store=basic', '--use-mock-keychain'];

/** Environnement de Chrome : l'écran virtuel, et l'interface en français. */
export const envChrome = (display = YOUTUBE.display) => ({ ...displayEnv(display), LANGUAGE: 'fr_FR', LANG: 'fr_FR.UTF-8' });

/** Rouvre le profil connecté avec Playwright (l'écran virtuel doit déjà tourner). */
export async function ouvrirYoutube({ display = YOUTUBE.display } = {}) {
	const context = await chromium.launchPersistentContext(YOUTUBE.profil, {
		executablePath: YOUTUBE.chrome,
		headless: false,
		viewport: null,
		locale: 'fr-FR',
		args: ARGS,
		// Sans --enable-automation : la page de connexion de Google refuse les navigateurs marqués comme automatisés.
		ignoreDefaultArgs: ['--enable-automation'],
		handleSIGINT: false,
		handleSIGTERM: false,
		handleSIGHUP: false,
		env: envChrome(display),
	});
	const page = context.pages()[0] ?? (await context.newPage());
	return { context, page };
}
