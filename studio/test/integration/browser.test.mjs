import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { startXvfb, stopProcess } from '../../lib/display.mjs';
import { ensureSession, openBrowser, SessionExpiree } from '../../lib/browser.mjs';

const fixture = (name) => pathToFileURL(join(import.meta.dirname, '..', 'fixtures', name)).href;

test('navigateur en mode tournage sur l’écran virtuel, plein écran 1920×1080', async () => {
	const xvfb = await startXvfb({ display: ':96' });
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	const { context, page } = await openBrowser({ url: fixture('sso.html'), mode: 'tournage', display: ':96', profileDir });
	try {
		const size = await page.evaluate(() => [window.innerWidth, window.innerHeight]);
		assert.deepEqual(size, [1920, 1080]);
	} finally {
		await context.close();
		await stopProcess(xvfb);
	}
});

test('ensureSession lève SessionExpiree quand la page a quitté l’hôte attendu', async () => {
	const xvfb = await startXvfb({ display: ':96' });
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	const { context, page } = await openBrowser({ url: fixture('sso.html'), mode: 'tournage', display: ':96', profileDir });
	try {
		await assert.rejects(ensureSession(page, 'https://mail-ng.linagora.com/', { timeout: 2000 }), SessionExpiree);
	} finally {
		await context.close();
		await stopProcess(xvfb);
	}
});

test('les cookies de session (SSO) survivent à la fermeture du navigateur grâce à saveSession', async () => {
	const { createServer } = await import('node:http');
	const { saveSession } = await import('../../lib/browser.mjs');
	const server = createServer((req, res) => {
		res.setHeader('Set-Cookie', 'sso=ouvert; Path=/'); // cookie de session : pas d'expiration
		res.end(`<!doctype html><title>${req.headers.cookie ?? 'aucun'}</title>`);
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const url = `http://127.0.0.1:${server.address().port}/`;
	const xvfb = await startXvfb({ display: ':96' });
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	const sessionFile = join(profileDir, '..', `session-${Date.now()}.json`);
	try {
		const a = await openBrowser({ url, mode: 'tournage', display: ':96', profileDir, sessionFile });
		await saveSession(a.context, sessionFile);
		await a.context.close();
		const b = await openBrowser({ url, mode: 'tournage', display: ':96', profileDir, sessionFile });
		assert.equal(await b.page.title(), 'sso=ouvert');
		await b.context.close();
	} finally {
		await stopProcess(xvfb);
		server.close();
	}
});

test('une page qui demande les notifications est refusée sans bulle (Twake Space le demande en cours de prise)', async () => {
	const { createServer } = await import('node:http');
	const server = createServer((req, res) => res.end('<!doctype html><title>notifications</title>'));
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const xvfb = await startXvfb({ display: ':96' });
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	try {
		const { context, page } = await openBrowser({ url: `http://127.0.0.1:${server.address().port}/`, mode: 'tournage', display: ':96', profileDir });
		try {
			// Sans le réglage, la demande resterait en attente de la bulle : la course la ferait échouer.
			const reponse = await page.evaluate(() => Promise.race([Notification.requestPermission(), new Promise((r) => setTimeout(() => r('bulle ouverte'), 3000))]));
			assert.equal(reponse, 'denied');
		} finally {
			await context.close();
		}
	} finally {
		await stopProcess(xvfb);
		server.close();
	}
});

test('traduction et saisie automatiques coupées dans le profil (leurs bulles apparaîtraient dans les vidéos)', async () => {
	const { readFile: lire } = await import('node:fs/promises');
	const xvfb = await startXvfb({ display: ':96' });
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	try {
		const { context } = await openBrowser({ url: fixture('sso.html'), mode: 'tournage', display: ':96', profileDir });
		await context.close();
		const prefs = JSON.parse(await lire(join(profileDir, 'Default', 'Preferences'), 'utf8'));
		assert.equal(prefs.translate?.enabled, false);
		assert.equal(prefs.autofill?.profile_enabled, false); // suggestions « Absent du bureau » sous les champs
		assert.equal(prefs.browser?.enable_spellchecking, false); // soulignés rouges du correcteur sous le texte saisi
		assert.equal(prefs.profile?.default_content_setting_values?.notifications, 2); // bulle « … souhaite afficher les notifications »
	} finally {
		await stopProcess(xvfb);
	}
});
