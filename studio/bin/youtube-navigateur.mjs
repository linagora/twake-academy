// Navigateur de YouTube Studio sur athena : profil Chrome à part, où Michel se connecte une fois à la chaîne
// @twakeai (par VNC, double facteur compris). Les scripts pilotent ensuite YouTube Studio dans ce profil, sans
// passer par l'API et son quota quotidien.
//   npm run youtube-navigateur -- connexion   écran :97 + VNC 5904 ; Entrée (ou Ctrl+C) quand la chaîne est ouverte
//   npm run youtube-navigateur -- verifier    la session ouvre-t-elle YouTube Studio sur la chaîne Twake AI ?
// La page de connexion de Google refuse un navigateur piloté par script : la connexion se fait dans un Chrome lancé tel
// quel, sans pilotage ; les scripts rouvrent ensuite le même profil avec Playwright (lib/youtube-navigateur.mjs).
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { ensureSecretsDir, VNC_PASSWORD_FILE } from '../lib/config.mjs';
import { startVnc, startXvfb, stopProcess } from '../lib/display.mjs';
import { ARGS, CHAINE, envChrome, ouvrirYoutube, YOUTUBE } from '../lib/youtube-navigateur.mjs';

const commande = process.argv[2];
if (import.meta.url === `file://${process.argv[1]}`) {
	await ensureSecretsDir();
	await mkdir(YOUTUBE.profil, { recursive: true, mode: 0o700 });
	if (commande === 'connexion') {
		if (!existsSync(VNC_PASSWORD_FILE)) await writeFile(VNC_PASSWORD_FILE, `${randomBytes(6).toString('base64url').slice(0, 8)}\n`, { mode: 0o600 });
		const xvfb = await startXvfb({ display: YOUTUBE.display });
		const vnc = await startVnc({ display: YOUTUBE.display, port: YOUTUBE.vnc });
		// Chrome lancé tel quel, sans Playwright : rien ne le signale comme automatisé à la page de connexion de Google.
		const chrome = spawn(YOUTUBE.chrome, [...ARGS, `--user-data-dir=${YOUTUBE.profil}`, YOUTUBE.studio], { stdio: 'ignore', env: envChrome() });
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
			// Page de la chaîne Twake AI, sans capture : le compte Google ouvre sinon la chaîne personnelle de Michel.
			await page.goto(`https://studio.youtube.com/channel/${CHAINE.id}`, { waitUntil: 'domcontentloaded' });
			await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
			const hote = new URL(page.url()).host;
			if (hote !== 'studio.youtube.com') {
				console.log(`Pas connecté : la page est sur ${hote}. Relancez « npm run youtube-navigateur -- connexion ».`);
				code = 3;
			} else if (!page.url().includes(CHAINE.id)) {
				console.log(`Connecté, mais YouTube Studio n'ouvre pas la chaîne ${CHAINE.nom} (${CHAINE.id}).`);
				code = 4;
			} else console.log(`YouTube Studio ouvert sur la chaîne ${CHAINE.nom}.`);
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
