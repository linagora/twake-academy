// Écran virtuel (Xvfb) et accès VNC local, pour que Michel se connecte au SSO dans le navigateur du studio.
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { DISPLAY, ensureSecretsDir, SCREEN, SECRETS_DIR, VNC_PASSWD_FILE, VNC_PORT } from './config.mjs';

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
	if (existsSync(`/tmp/.X${display.slice(1)}-lock`)) throw new Error(`L'écran ${display} est déjà utilisé (/tmp/.X${display.slice(1)}-lock).`);
	const auth = await newCookie(display);
	const proc = spawn('Xvfb', [display, '-auth', auth, '-screen', '0', `${w}x${h}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' });
	await waitFor(
		async () => (await run('xdotool', ['getdisplaygeometry'], { env: displayEnv(display) })).stdout.trim() === `${w} ${h}`,
		`Xvfb ${display}`
	);
	return proc;
}

export async function startVnc({ display = DISPLAY, port = VNC_PORT, passwdFile = VNC_PASSWD_FILE } = {}) {
	const proc = spawn('x11vnc', ['-display', display, '-auth', xauthFile(display), '-localhost', '-rfbport', String(port), '-rfbauth', passwdFile, '-forever', '-shared', '-noxdamage', '-quiet'], { stdio: 'ignore' });
	await waitFor(async () => (await run('bash', ['-c', `exec 3<>/dev/tcp/127.0.0.1/${port}`])) !== undefined, `x11vnc :${port}`);
	return proc;
}

export async function stopProcess(proc) {
	if (!proc || proc.exitCode !== null) return;
	proc.kill('SIGTERM');
	await once(proc, 'exit');
}
