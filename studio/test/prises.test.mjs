import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { tournerPrises } from '../lib/prises.mjs';

function fausse() {
	const page = new EventEmitter();
	page.off = page.removeListener;
	page.visites = [];
	page.goto = async (url) => page.visites.push(url);
	page.url = () => page.visites.at(-1) ?? 'about:blank';
	page.waitForLoadState = async () => {};
	return page;
}
const coupure = { failure: () => ({ errorText: 'net::ERR_NETWORK_CHANGED' }), url: () => 'https://x/' };

test('une prise coupée par le réseau est refaite en repartant de l’adresse du scénario', async () => {
	const page = fausse();
	let n = 0;
	const r = await tournerPrises({ page, url: 'https://app.test/', mode: 'film', log: () => {}, jouer: async () => {
		if (++n === 1) page.emit('requestfailed', coupure);
		return `prise ${n}`;
	} });
	assert.equal(r, 'prise 2');
	assert.deepEqual(page.visites, ['https://app.test/']); // la 1re prise part de la page déjà ouverte
});

test('en répétition, une coupure ne relance pas', async () => {
	const page = fausse();
	let n = 0;
	await tournerPrises({ page, url: 'https://app.test/', mode: 'repetition', log: () => {}, jouer: async () => { n++; page.emit('requestfailed', coupure); } });
	assert.equal(n, 1);
});

test('trois prises coupées : abandon', async () => {
	const page = fausse();
	await assert.rejects(tournerPrises({ page, url: 'https://app.test/', mode: 'captures', log: () => {}, jouer: async () => page.emit('requestfailed', coupure) }), /3 prises/);
});

test('tolerer : une prise coupée par le réseau est gardée, sans nouvelle prise', async () => {
	const page = fausse();
	let n = 0;
	const r = await tournerPrises({ page, url: 'https://app.test/', mode: 'film', tolerer: true, log: () => {}, jouer: async () => {
		n++;
		page.emit('requestfailed', coupure);
		return `prise ${n}`;
	} });
	assert.equal(r, 'prise 1');
	assert.deepEqual(page.visites, []);
});
