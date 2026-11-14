import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { naviguer, surveillerCoupures } from '../lib/browser.mjs';

// Les conteneurs Docker de la machine changent ses adresses IPv6 : Chromium coupe alors ses navigations.
test('naviguer relance une navigation coupée par ERR_NETWORK_CHANGED', async () => {
	let appels = 0;
	const page = { async goto() { if (++appels < 3) throw new Error('page.goto: net::ERR_NETWORK_CHANGED at https://x/'); } };
	await naviguer(page, 'https://x/', { pause: 0 });
	assert.equal(appels, 3);
});

test('naviguer abandonne après le nombre d’essais et ne relance pas les autres erreurs', async () => {
	let appels = 0;
	const coupee = { async goto() { appels++; throw new Error('net::ERR_NETWORK_CHANGED'); } };
	await assert.rejects(naviguer(coupee, 'https://x/', { essais: 2, pause: 0 }), /ERR_NETWORK_CHANGED/);
	assert.equal(appels, 2);
	appels = 0;
	const refus = { async goto() { appels++; throw new Error('net::ERR_CONNECTION_REFUSED'); } };
	await assert.rejects(naviguer(refus, 'https://x/', { pause: 0 }), /REFUSED/);
	assert.equal(appels, 1);
});

test('surveillerCoupures compte les requêtes coupées par un changement de réseau, et elles seules', () => {
	const page = new EventEmitter();
	page.off = page.removeListener;
	const echec = (errorText) => ({ failure: () => ({ errorText }), url: () => 'https://x/' });
	const s = surveillerCoupures(page);
	page.emit('requestfailed', echec('net::ERR_NETWORK_CHANGED'));
	page.emit('requestfailed', echec('net::ERR_ABORTED'));
	assert.equal(s.nombre(), 1);
	s.arreter();
	page.emit('requestfailed', echec('net::ERR_NETWORK_CHANGED'));
	assert.equal(s.nombre(), 1);
});

test('ensureSession relance la navigation sur une page d’erreur réseau au lieu d’annoncer une session expirée', async () => {
	const { ensureSession } = await import('../lib/browser.mjs');
	const urls = ['chrome-error://chromewebdata/', 'https://mail.test/boite'];
	const page = { url: () => urls[0], waitForLoadState: async () => {}, goto: async () => urls.shift() };
	await ensureSession(page, 'https://mail.test/', { timeout: 10, pause: 0 });
	assert.equal(page.url(), 'https://mail.test/boite');
});
