// Ouvre le navigateur du studio sur l'écran virtuel, accessible en VNC par tunnel SSH, pour se connecter au SSO.
// Compte de démo (STUDIO_COMPTE=demo) : connexion par script, sans VNC ; chaque application est ouverte une fois et
// la commande dit lesquelles s'ouvrent (code 3 si la connexion échoue, 1 si une application ne s'ouvre pas).
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { adapterAuCompte, APPLICATIONS } from '../lib/compte.mjs';
import { COMPTE, ensureSecretsDir, VNC_PASSWORD_FILE, VNC_PORT } from '../lib/config.mjs';
import { fermerEcranSiEchec, startVnc, startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, lireIdentifiants, naviguer, openBrowser, RECONNEXION, saveSession, seConnecter, SessionExpiree, surLeSso } from '../lib/browser.mjs';

const url = adapterAuCompte(process.argv[2] ?? 'https://mail-ng.linagora.com/', COMPTE);
await ensureSecretsDir();

/** Cible visible dans la page ou l'un de ses cadres (Docs et Grist s'affichent dans un cadre de la coquille Twake). */
async function visibleDansCadres(page, { role, nom }) {
	for (const cadre of page.frames()) {
		const cible = cadre.getByRole(role, { name: new RegExp(nom) }).first();
		if (await cible.isVisible().catch(() => false)) return cible;
	}
	return null;
}

/**
 * Connexion propre à une application (Docs, Grist, BigBlueButton) : son bouton de connexion, puis le SSO dans la page
 * ou dans un cadre. La première fois, le SSO demande le consentement (« L'application voudrait : … ») : accepté pour
 * le compte de démo, qui n'a pas d'autre usage, seulement si la page nomme l'application attendue (`consentement`) ;
 * tout autre consentement est refusé et arrête la connexion. Rien d'autre n'est cliqué.
 */
async function connecterApplication(page, { nom, connexion, consentement }) {
	const bouton = await visibleDansCadres(page, connexion);
	if (!bouton) return 'déjà connectée';
	await bouton.click();
	for (let i = 0; i < 30; i++) {
		await page.waitForTimeout(1000);
		const sso = page.frames().filter((cadre) => surLeSso(cadre.url()));
		for (const cadre of sso) {
			const accepter = cadre.getByRole('button', { name: /Accepter|Accept/ }).first();
			if (await accepter.isVisible().catch(() => false)) {
				const texte = await cadre.locator('body').innerText().catch(() => '');
				if (!consentement?.test(texte)) throw new Error(`consentement SSO inattendu pour ${nom} : refusé, à vérifier à la main`);
				await accepter.click();
			}
			else if (await cadre.locator('input[name="password"]').isVisible().catch(() => false)) await seConnecter(cadre, await lireIdentifiants());
		}
		if (!sso.length && !(await visibleDansCadres(page, connexion))) return 'connectée';
	}
	throw new Error('connexion propre à l’application non aboutie');
}

if (RECONNEXION) {
	const xvfb = await startXvfb();
	const { context, page } = await openBrowser({ url, mode: 'login' }).catch(fermerEcranSiEchec(xvfb));
	let code = 0;
	try {
		await ensureSession(page, url, { timeout: 30000 });
		console.log(`Compte ${COMPTE.nom} connecté.`);
		for (const application of adapterAuCompte(APPLICATIONS, COMPTE)) {
			try {
				await naviguer(page, application.url);
				await ensureSession(page, application.url, { timeout: 30000 });
				const etat = application.connexion ? ` (${await page.waitForTimeout(5000).then(() => connecterApplication(page, application))})` : '';
				console.log(`  ${application.nom} : ${application.url} ouverte${etat}`);
			} catch (error) {
				if (error instanceof SessionExpiree) throw error;
				console.log(`  ${application.nom} : ${application.url} ne s'ouvre pas (${error.message.split('\n')[0]})`);
				code = 1;
			}
		}
		await saveSession(context);
	} catch (error) {
		console.error(error.message);
		code = error instanceof SessionExpiree ? 3 : 1;
	} finally {
		await context.close().catch(() => {});
		await stopProcess(xvfb);
	}
	process.exit(code);
}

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
