import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startXvfb, stopProcess } from '../../lib/display.mjs';
import { openBrowser } from '../../lib/browser.mjs';
import { changerLangue } from '../../lib/langue.mjs';

const html = await readFile(join(import.meta.dirname, '..', 'fixtures', 'langue.html'), 'utf8');
let xvfb, server, url;
before(async () => {
	xvfb = await startXvfb({ display: ':98' });
	server = createServer((req, res) => res.end(html));
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	url = `http://127.0.0.1:${server.address().port}/`;
});
after(async () => {
	server.close();
	await stopProcess(xvfb);
});
const ouvrir = async () => openBrowser({ url, mode: 'tournage', display: ':98', profileDir: await mkdtemp(join(tmpdir(), 'kb-profile-')) });
const libelles = { fr: 'Français', en: 'English' };

test('changerLangue bascule la langue du compte puis revient, en vérifiant chaque fois', async () => {
	const { context, page } = await ouvrir();
	try {
		await changerLangue(page, { url, libelles, de: 'fr', vers: 'en' });
		assert.equal(await page.locator('#valeur').innerText(), 'English');
		await changerLangue(page, { url, libelles, de: 'en', vers: 'fr' });
		assert.equal(await page.locator('#valeur').innerText(), 'Français');
	} finally {
		await context.close();
	}
});

test('changerLangue échoue si la langue n’a pas changé', async () => {
	const { context, page } = await ouvrir();
	try {
		await page.evaluate(() => (document.body.dataset.bloque = 'oui'));
		await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.body.dataset.bloque = 'oui')));
		await assert.rejects(changerLangue(page, { url, libelles, de: 'fr', vers: 'en', timeout: 2000 }), /English/);
	} finally {
		await context.close();
	}
});

test('changerLangue ne fait rien si le compte est déjà dans la langue voulue', async () => {
	const { context, page } = await ouvrir();
	try {
		await changerLangue(page, { url, libelles, de: 'en', vers: 'fr', timeout: 2000 });
		assert.equal(await page.locator('#valeur').innerText(), 'Français');
	} finally {
		await context.close();
	}
});
