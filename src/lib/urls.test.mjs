import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBase, urlHelpers } from './urls.mjs';

const sans = urlHelpers('/', ['fr', 'en'], 'fr');
const client = urlHelpers('/docaposte/', ['fr', 'en'], 'fr');

test('normalizeBase retire la barre finale', () => {
	assert.equal(normalizeBase('/'), '');
	assert.equal(normalizeBase(''), '');
	assert.equal(normalizeBase('/docaposte/'), '/docaposte');
	assert.equal(normalizeBase('/docaposte'), '/docaposte');
});

test('pageUrl sans préfixe : adresses inchangées', () => {
	assert.equal(sans.pageUrl('fr'), '/fr/');
	assert.equal(sans.pageUrl('en', 'modules/mail'), '/en/modules/mail/');
});

test('pageUrl avec préfixe', () => {
	assert.equal(client.pageUrl('fr'), '/docaposte/fr/');
	assert.equal(client.pageUrl('en', 'modules/mail'), '/docaposte/en/modules/mail/');
});

test('splitPathname retire le préfixe du build', () => {
	assert.deepEqual(client.splitPathname('/docaposte/en/modules/mail/'), { locale: 'en', path: 'modules/mail' });
	assert.deepEqual(client.splitPathname('/docaposte/'), { locale: 'fr', path: '' });
	assert.deepEqual(client.splitPathname('/docaposte'), { locale: 'fr', path: '' });
	assert.deepEqual(client.splitPathname('/fr/videos/'), { locale: 'fr', path: 'videos' });
	assert.deepEqual(sans.splitPathname('/en/'), { locale: 'en', path: '' });
});

test('splitPathname ne retire pas un préfixe partiel', () => {
	assert.deepEqual(client.splitPathname('/docaposteX/fr/'), { locale: 'fr', path: 'docaposteX/fr' });
});

test('aller-retour de langue sous préfixe (sélecteur de langue)', () => {
	const { path } = client.splitPathname('/docaposte/fr/modules/mail/');
	assert.equal(client.pageUrl('en', path), '/docaposte/en/modules/mail/');
});
