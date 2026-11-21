import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accessLocations, accessMaps, groupPattern, refusalPage, spacesPage } from './nginx-clients.mjs';

/** Traduit l'expression nginx (« "~…" ») en RegExp JavaScript (même syntaxe PCRE pour ces motifs). */
const asRegExp = (pattern) => new RegExp(pattern.replace(/^"~/, '').replace(/"$/, ''));

const clients = [
	{ id: 'docaposte', nom: { fr: 'Docaposte' }, groupe: 'docaposte' },
	{ id: 'mauritius-telecom', nom: { fr: 'Mauritius Telecom' }, groupe: 'mauritius-telecom' },
];

test('groupPattern : seul l’élément entier de la liste correspond', () => {
	const docaposte = asRegExp(groupPattern('docaposte'));
	assert.ok(docaposte.test('docaposte'));
	assert.ok(docaposte.test('linagora,docaposte'));
	assert.ok(docaposte.test('docaposte, linagora'));
	assert.ok(!docaposte.test('docaposte-rh'));
	assert.ok(!docaposte.test('pre-docaposte'));
	// oauth2-proxy envoie une ligne par groupe, que nginx joint avec « , » : les deux formes correspondent.
	assert.ok(docaposte.test('linagora, docaposte'));
	assert.ok(docaposte.test('linagora,docaposte'));
	assert.ok(!docaposte.test(' docaposte'));
	assert.ok(!docaposte.test('linagora, docaposte-rh'));
	const dotted = asRegExp(groupPattern('groupe.fr'));
	assert.ok(dotted.test('groupe.fr'));
	assert.ok(!dotted.test('groupeXfr'));
});

test('accessMaps : une variable par client, ouverte au groupe LINAGORA', () => {
	const conf = accessMaps(clients, 'linagora');
	assert.match(conf, /map \$http_x_forwarded_groups \$kb_staff \{/);
	assert.match(conf, /map \$http_x_forwarded_groups \$kb_client_mauritius_telecom \{\n {4}default \$kb_staff;/);
	assert.ok(conf.includes(`${groupPattern('docaposte')} 1;`));
});

test('accessMaps : une personne de deux clients arrive sur le premier par ordre alphabétique', () => {
	const conf = accessMaps([...clients].reverse(), 'linagora');
	const home = conf.slice(conf.indexOf('$kb_home'));
	assert.ok(home.indexOf('/docaposte/fr/') < home.indexOf('/mauritius-telecom/fr/'));
});

test('accessLocations : refus sans le groupe, arrivée, liste réservée à LINAGORA', () => {
	const conf = accessLocations(clients);
	assert.match(conf, /location \/docaposte\/ \{\n {4}if \(\$kb_client_docaposte = 0\) \{ return 403; \}/);
	assert.match(conf, /location \/_espaces\/ \{\n {4}if \(\$kb_staff = 0\) \{ return 403; \}/);
	assert.match(conf, /location = \/ \{/);
	assert.match(conf, /location \/docaposte\/ \{[\s\S]*?error_page 404 \/docaposte\/404\.html;/);
	assert.equal(conf.match(/Cache-Control "private, no-cache" always/g).length, 3);
});

test('pages communes : liste des espaces et refus sans nom de client', () => {
	assert.match(spacesPage(clients), /href="\/mauritius-telecom\/fr\/">Mauritius Telecom</);
	const refusal = refusalPage('https://academy.example');
	assert.ok(!refusal.includes('Docaposte') && !refusal.includes('Mauritius'));
	assert.match(refusal, /href="https:\/\/academy\.example\/fr\/"/);
});
