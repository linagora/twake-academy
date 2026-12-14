import { test } from 'node:test';
import assert from 'node:assert/strict';
import { internalLinksPlugin, localTarget } from './internal-links.mjs';

const published = new Set(['fr', 'en', 'fr/modules/mail', 'en/modules/mail', 'fr/modules/drive']);
const link = (url) => ({ type: 'link', url, children: [{ type: 'text', value: 'Drive' }] });

/** Opérations demandées par le plugin sur un lien. */
function run(options, node) {
	const visitors = internalLinksPlugin(options)({ source: '', sourceFormat: 'mdx' });
	const calls = [];
	visitors?.link(node, {
		setProperty: (_, key, value) => calls.push(['set', key, value]),
		replaceNode: (_, value) => calls.push(['replace', value]),
		textContent: () => 'Drive',
	});
	return calls;
}

const client = { base: '/docaposte', published };

test('builds public et interne : aucun traitement', () => {
	assert.equal(internalLinksPlugin({})({ source: '', sourceFormat: 'mdx' }), undefined);
});

test('espace client : préfixe ajouté, ancre conservée', () => {
	assert.deepEqual(run(client, link('/fr/modules/mail/')), [['set', 'url', '/docaposte/fr/modules/mail/']]);
	assert.deepEqual(run(client, link('/fr/modules/mail/#delegation')), [['set', 'url', '/docaposte/fr/modules/mail/#delegation']]);
});

test('repli de langue : /en/modules/drive/ existe par la page française', () => {
	assert.deepEqual(run(client, link('/en/modules/drive/')), [['set', 'url', '/docaposte/en/modules/drive/']]);
});

test('page absente du build : le lien devient du texte', () => {
	assert.deepEqual(run(client, link('/fr/modules/agenda/')), [['replace', { type: 'text', value: 'Drive' }]]);
});

test('la visibilité du même lien dépend des pages publiées pour chaque client', () => {
	const destination = link('/fr/modules/agenda/?vue=semaine#creation');
	const avecAgenda = { base: '/client-avec-agenda', published: new Set(['fr/modules/agenda']) };
	const sansAgenda = { base: '/client-sans-agenda', published: new Set(['fr/modules/mail']) };
	assert.deepEqual(run(avecAgenda, destination), [['set', 'url', '/client-avec-agenda/fr/modules/agenda/?vue=semaine#creation']]);
	assert.deepEqual(run(sansAgenda, destination), [['replace', { type: 'text', value: 'Drive' }]]);
});

test('liens externes, relatifs et fichiers : ignorés', () => {
	for (const url of ['https://twake.ai/', './apercu.png', '/favicon.png', '/_astro/x.js', '#ancre']) {
		assert.deepEqual(run(client, link(url)), [], url);
	}
});

test('localTarget', () => {
	assert.deepEqual(localTarget('/fr/modules/mail/'), { locale: 'fr', path: 'modules/mail' });
	assert.deepEqual(localTarget('/en'), { locale: 'en', path: '' });
	assert.equal(localTarget('/de/x/'), undefined);
});
