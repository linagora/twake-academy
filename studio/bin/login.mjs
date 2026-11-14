// Ouvre le navigateur du studio sur l'écran virtuel, accessible en VNC par tunnel SSH, pour se connecter au SSO.
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { ensureSecretsDir, VNC_PASSWORD_FILE, VNC_PORT } from '../lib/config.mjs';
import { startVnc, startXvfb, stopProcess } from '../lib/display.mjs';
import { openBrowser, saveSession } from '../lib/browser.mjs';

const url = process.argv[2] ?? 'https://mail-ng.linagora.com/';
await ensureSecretsDir();
if (!existsSync(VNC_PASSWORD_FILE)) {
	const password = randomBytes(6).toString('base64url').slice(0, 8); // VNC : 8 caractères au plus
	await writeFile(VNC_PASSWORD_FILE, `${password}\n`, { mode: 0o600 });
}

const xvfb = await startXvfb();
const vnc = await startVnc();
const { context } = await openBrowser({ url, mode: 'login' });
console.log(`
Navigateur prêt sur ${url}.
1. Sur votre Mac : ssh -N -L ${VNC_PORT}:localhost:${VNC_PORT} ${process.env.USER}@${hostname()}
2. Ouvrez vnc://localhost:${VNC_PORT} (Partage d'écran). Mot de passe : cat ${VNC_PASSWORD_FILE} dans votre propre session SSH.
3. Connectez-vous au SSO, puis ouvrez Mail, Calendar, Chat, Drive, Space, Visio, l’assistant et Projects une fois chacun.
Appuyez sur Entrée ici (ou Ctrl+C) quand c'est fait.`);

// Enregistrée aussi en cours de route : un arrêt brutal ne perd pas la connexion au SSO.
const enregistrement = setInterval(() => saveSession(context).catch(() => {}), 10_000);
let fermeture;
const fermer = () => (fermeture ??= (async () => {
	clearInterval(enregistrement);
	await saveSession(context).catch((error) => console.error(`Cookies de session non enregistrés : ${error.message}`));
	await context.close().catch(() => {});
	await stopProcess(vnc);
	await stopProcess(xvfb);
	process.exit(0);
})());
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, fermer); // fermer() ne s'exécute qu'une fois
for (const flux of [process.stdout, process.stderr]) flux.on('error', () => {});
await createInterface({ input: process.stdin }).question('');
await fermer();
