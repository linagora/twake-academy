// Navigateur de YouTube Studio sur athena : profil Chromium à part, où Michel se connecte une fois à la chaîne
// @twakeai (par VNC, double facteur compris). Les scripts pilotent ensuite YouTube Studio dans ce profil, sans
// passer par l'API et son quota quotidien.
//   npm run youtube-navigateur -- connexion   écran :97 + VNC 5904 ; Entrée (ou Ctrl+C) quand la chaîne est ouverte
//   npm run youtube-navigateur -- verifier    la session ouvre-t-elle YouTube Studio ? (capture dans out/youtube/)
// Google Chrome (pas le Chromium de test de Playwright) : la page de connexion de Google refuse un navigateur piloté
// par script (« Ce navigateur ou cette application ne sont peut-être pas sécurisés », 2026-11-29). La connexion se fait
// donc dans un Chrome lancé tel quel, sans pilotage ; les scripts rouvrent ensuite le même profil avec Playwright.
// Pas de port de débogage réseau : Playwright parle au navigateur par un tube, qu'aucun autre compte de la machine
// ne peut utiliser. Le profil vit dans le dossier des secrets (700).
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { chromium } from 'playwright';
import { ensureSecretsDir, OUT_DIR, SCREEN, SECRETS_DIR, VNC_PASSWORD_FILE } from '../lib/config.mjs';
import { displayEnv, startVnc, startXvfb, stopProcess } from '../lib/display.mjs';

export const YOUTUBE = { display: ':97', vnc: 5904, profil: join(SECRETS_DIR, 'profil-youtube-chrome'), chrome: '/usr/bin/google-chrome', studio: 'https://studio.youtube.com/' };
// Même stockage des mots de passe et des cookies que Playwright (--password-store=basic) : sinon Chrome chiffrerait les
// cookies de la connexion avec une autre clé, et le profil rouvert par les scripts ne serait pas connecté.
const ARGS = ['--window-position=0,0', `--window-size=${SCREEN.width},${SCREEN.height}`, '--lang=fr-FR', '--no-first-run', '--disable-session-crashed-bubble', '--password-store=basic', '--use-mock-keychain'];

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
		env: { ...displayEnv(display), LANGUAGE: 'fr_FR', LANG: 'fr_FR.UTF-8' },
	});
	const page = context.pages()[0] ?? (await context.newPage());
	return { context, page };
}

const commande = process.argv[2];
if (import.meta.url === `file://${process.argv[1]}`) {
	await ensureSecretsDir();
	await mkdir(YOUTUBE.profil, { recursive: true, mode: 0o700 });
	if (commande === 'connexion') {
		if (!existsSync(VNC_PASSWORD_FILE)) await writeFile(VNC_PASSWORD_FILE, `${randomBytes(6).toString('base64url').slice(0, 8)}\n`, { mode: 0o600 });
		const xvfb = await startXvfb({ display: YOUTUBE.display });
		const vnc = await startVnc({ display: YOUTUBE.display, port: YOUTUBE.vnc });
		// Chrome lancé tel quel, sans Playwright : rien ne le signale comme automatisé à la page de connexion de Google.
		const chrome = spawn(YOUTUBE.chrome, [...ARGS, `--user-data-dir=${YOUTUBE.profil}`, YOUTUBE.studio], { stdio: 'ignore', env: { ...displayEnv(YOUTUBE.display), LANGUAGE: 'fr_FR', LANG: 'fr_FR.UTF-8' } });
		console.log(`
Navigateur YouTube prêt (écran ${YOUTUBE.display}).
1. Sur votre Mac : ssh -N -L ${YOUTUBE.vnc}:localhost:${YOUTUBE.vnc} ${process.env.USER}@${hostname()}
2. Ouvrez vnc://localhost:${YOUTUBE.vnc} (Partage d'écran). Mot de passe : cat ${VNC_PASSWORD_FILE} dans votre propre session SSH.
3. Connectez-vous au compte Google de la chaîne @twakeai, jusqu'à voir YouTube Studio.
Appuyez sur Entrée ici (ou Ctrl+C) quand c'est fait.`);
		let fini;
		const fermer = () => (fini ??= (async () => {
			await stopProcess(chrome);
			await stopProcess(vnc);
			await stopProcess(xvfb);
			process.exit(0);
		})());
		for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, fermer);
		await createInterface({ input: process.stdin }).question('');
		await fermer();
	} else if (commande === 'verifier') {
		const xvfb = await startXvfb({ display: YOUTUBE.display });
		const { context, page } = await ouvrirYoutube();
		let code = 0;
		try {
			await page.goto(YOUTUBE.studio, { waitUntil: 'domcontentloaded' });
			await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
			const hote = new URL(page.url()).host;
			const dossier = join(OUT_DIR, 'youtube');
			await mkdir(dossier, { recursive: true });
			await page.screenshot({ path: join(dossier, 'verifier.png') });
			if (hote !== 'studio.youtube.com') {
				console.log(`Pas connecté : la page est sur ${hote}. Relancez « npm run youtube-navigateur -- connexion ».`);
				code = 3;
			} else console.log(`YouTube Studio ouvert. Capture : ${join(dossier, 'verifier.png')}`);
		} finally {
			await context.close().catch(() => {});
			await stopProcess(xvfb);
		}
		process.exit(code);
	} else {
		console.error('Commandes : connexion, verifier');
		process.exit(1);
	}
}
