// Écran virtuel (Xvfb) et accès VNC local, pour que Michel se connecte au SSO dans le navigateur du studio.
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { DISPLAY, ensureSecretsDir, SCREEN, SECRETS_DIR, VERROU, VNC_PASSWORD_FILE, VNC_PORT } from './config.mjs';

const run = promisify(execFile);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(check, what, tries = 50) {
	for (let i = 0; i < tries; i++) {
		if (await check().catch(() => false)) return;
		await sleep(100);
	}
	throw new Error(`${what} ne répond pas`);
}

/** Cookie d'accès X de l'écran (0600) : sans lui, les autres comptes de la machine pourraient lire l'écran ou y taper. */
export const xauthFile = (display = DISPLAY) => join(SECRETS_DIR, `Xauthority-${display.slice(1)}`);

/** Environnement d'un programme qui utilise l'écran virtuel. */
export const displayEnv = (display = DISPLAY) => ({ ...process.env, DISPLAY: display, XAUTHORITY: xauthFile(display) });

async function newCookie(display) {
	await ensureSecretsDir();
	const file = xauthFile(display);
	await rm(file, { force: true });
	await writeFile(file, '', { mode: 0o600 });
	await run('xauth', ['-f', file, 'add', display, '.', randomBytes(16).toString('hex')]);
	return file;
}

// Écran virtuel plus grand d'un pixel : sans gestionnaire de fenêtres, Chrome en plein écran
// perd un pixel en largeur et en hauteur ; la page fait ainsi exactement `screen`, en (0, 0).
export async function startXvfb({ display = DISPLAY, screen = SCREEN } = {}) {
	const w = screen.width + 1;
	const h = screen.height + 1;
	if (existsSync(`/tmp/.X${display.slice(1)}-lock`)) throw new Error(`L'écran ${display} est déjà utilisé (/tmp/.X${display.slice(1)}-lock). Une commande du studio à la fois par compte : flock ${VERROU} npm run …`);
	const auth = await newCookie(display);
	// detached : son propre groupe de processus. Un Ctrl+C (envoyé à tout le groupe du terminal) tuerait sinon l'écran,
	// et avec lui le navigateur, avant que la remise en état du compte ait pu s'exécuter.
	const proc = spawn('Xvfb', [display, '-auth', auth, '-screen', '0', `${w}x${h}x24`, '-nolisten', 'tcp'], { stdio: 'ignore', detached: true });
	try {
		await waitFor(
			async () => (await run('xdotool', ['getdisplaygeometry'], { env: displayEnv(display) })).stdout.trim() === `${w} ${h}`,
			`Xvfb ${display}`
		);
	} catch (error) {
		// Écran détaché qui ne répond pas (disque plein, par exemple) : arrêté, sinon il garderait son verrou
		// (/tmp/.X<n>-lock) et toutes les commandes suivantes du compte refuseraient de démarrer.
		await stopProcess(proc);
		throw error;
	}
	return proc;
}

// Le mot de passe est lu dans son fichier (600), jamais passé en argument : `ps` le montrerait à tous.
// x11vnc doit écouter lui-même sur 127.0.0.1 et ::1 : un autre compte qui aurait pris le port
// recevrait sinon le tunnel de Michel et pourrait lui montrer une fausse page de connexion.
export async function startVnc({ display = DISPLAY, port = VNC_PORT, passwordFile = VNC_PASSWORD_FILE } = {}) {
	const proc = spawn('x11vnc', ['-display', display, '-auth', xauthFile(display), '-localhost', '-rfbport', String(port), '-passwdfile', passwordFile, '-forever', '-shared', '-noxdamage', '-quiet'], { stdio: 'ignore', detached: true });
	const ecoute = async () => {
		if (proc.exitCode !== null) throw new Error('x11vnc arrêté');
		const { stdout } = await run('ss', ['-Hltnp', `sport = :${port}`]);
		const siennes = stdout.split('\n').filter((l) => l.includes(`pid=${proc.pid},`));
		return ['127.0.0.1', '[::1]'].every((a) => siennes.some((l) => l.includes(`${a}:${port} `)));
	};
	try {
		await waitFor(ecoute, `x11vnc :${port}`, 30);
	} catch {
		await stopProcess(proc);
		throw new Error(`x11vnc n'a pas pu prendre le port ${port} (déjà utilisé par un autre programme ?)`);
	}
	return proc;
}

export async function stopProcess(proc) {
	if (!proc || proc.exitCode !== null) return;
	proc.kill('SIGTERM');
	await once(proc, 'exit');
}

/** À passer à .catch() de openBrowser : un navigateur qui ne démarre pas (adresse injoignable) ne laisse pas l'écran virtuel occupé. */
export const fermerEcranSiEchec = (proc) => async (error) => {
	await stopProcess(proc);
	throw error;
};
