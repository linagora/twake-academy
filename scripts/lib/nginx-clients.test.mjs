import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accessMaps, groupPattern, interneGuard, refusalPage, spaceLocations, spacesPage, staffEmailPattern } from './nginx-clients.mjs';

/** Traduit une expression nginx (« "~…" » ou « "~*…" ») en RegExp JavaScript. */
const asRegExp = (pattern) => {
	const insensitive = pattern.startsWith('"~*');
	return new RegExp(pattern.replace(/^"~\*?/, '').replace(/"$/, ''), insensitive ? 'i' : '');
};

const clients = [
	{ id: 'mauritius-telecom', nom: { fr: 'Mauritius Telecom' }, groupe: 'mauritius-telecom', modules: ['mail', 'chat', 'ia'] },
	{ id: 'docaposte', nom: { fr: 'Docaposte' }, groupe: 'docaposte', modules: ['mail'] },
];
const conf = accessMaps(clients, { staffGroup: 'linagora', staffEmailDomain: 'linagora.com' });

test('groupPattern : élément entier, séparateur « , » ou « ,»', () => {
	const g = asRegExp(groupPattern('docaposte'));
	assert.ok(g.test('docaposte') && g.test('linagora, docaposte') && g.test('linagora,docaposte'));
	assert.ok(!g.test(' docaposte') && !g.test('docaposte-rh') && !g.test('pre-docaposte'));
});

test('staffEmailPattern : adresse du domaine, sans tenir compte de la casse, ancrée', () => {
	const s = asRegExp(staffEmailPattern('linagora.com'));
	assert.ok(s.test('michel@linagora.com') && s.test('Michel@LINAGORA.com'));
	assert.ok(!s.test('x@linagora.com.evil.example') && !s.test('x@linagoraxcom') && !s.test('linagora.com') && !s.test(''));
});

test('accessMaps : collaborateur par adresse ou par groupe, compte par table secrète', () => {
	assert.match(conf, /map \$http_x_forwarded_email \$kb_staff_adresse \{/);
	assert.match(conf, /map "\$kb_staff_adresse\$kb_staff_groupe" \$kb_staff \{\n {4}default 1;\n {4}00 0;/);
	assert.match(conf, /map \$http_x_forwarded_user \$kb_compte \{\n {4}default "";\n {4}include \/etc\/nginx\/comptes\/\*\.conf;/);
});

test('accessMaps : accès à un espace = collaborateur, compte du client ou groupe du client', () => {
	assert.match(
		conf,
		/map "\$kb_staff:\$kb_compte:\$kb_groupe_docaposte" \$kb_client_docaposte \{\n {4}default 0;\n {4}"~\^1:" 1;\n {4}"~\^0:docaposte:" 1;\n {4}"~:1\$" 1;/
	);
	assert.match(conf, /\$kb_client_mauritius_telecom/);
});

test('accessMaps : aiguillage (collaborateur, espace du compte, refus) dans un ordre stable', () => {
	assert.match(conf, /map "\$kb_staff\|\$kb_espace" \$kb_aiguillage \{\n {4}default refus;/);
	const espaces = conf.slice(conf.indexOf('$kb_espace_groupe'));
	assert.ok(espaces.indexOf('docaposte;') < espaces.indexOf('mauritius-telecom;'));
});

test('accessMaps : map_hash_bucket_size avant tout map (identifiants longs)', () => {
	const i = conf.indexOf('map_hash_bucket_size 256;');
	assert.ok(i > 0 && i < conf.indexOf('map '));
	assert.equal((conf.match(/map_hash_bucket_size/g) ?? []).length, 1);
});

test('accessMaps : l’aiguillage ne connaît que les clients de l’image, dans la langue de la page', () => {
	assert.match(conf, /"~\^0\\\|\(\?<e>docaposte\|mauritius-telecom\)\$" \/\$e\/\$kb_langue\/;/);
	assert.ok(!conf.includes('[a-z0-9-]+)$" /$e'));
	assert.match(conf, /map \$uri \$kb_langue \{\n {4}default fr;\n {4}"~\^\/\(_espaces\/\)\?en\(\/\|\$\)" en;\n\}/);
	const langue = asRegExp('"~^/(_espaces/)?en(/|$)"');
	assert.ok(langue.test('/en/') && langue.test('/en') && langue.test('/_espaces/en/') && langue.test('/en/modules/'));
	assert.ok(!langue.test('/fr/') && !langue.test('/enquete/') && !langue.test('/_espaces/'));
});

test('accessMaps : map_hash_bucket_size avant tout map (identifiants longs)', () => {
	const i = conf.indexOf('map_hash_bucket_size 256;');
	assert.ok(i > 0 && i < conf.indexOf('map '));
	assert.equal((conf.match(/map_hash_bucket_size/g) ?? []).length, 1);
});

test('accessMaps : l’aiguillage ne connaît que les clients de l’image, dans la langue de la page', () => {
	assert.match(conf, /"~\^0\\\|\(\?<e>docaposte\|mauritius-telecom\)\$" \/\$e\/\$kb_langue\/;/);
	assert.ok(!conf.includes('[a-z0-9-]+)$" /$e'));
	assert.match(conf, /map \$uri \$kb_langue \{\n {4}default fr;\n {4}"~\^\/\(_espaces\/\)\?en\(\/\|\$\)" en;\n\}/);
	const langue = asRegExp('"~^/(_espaces/)?en(/|$)"');
	assert.ok(langue.test('/en/') && langue.test('/en') && langue.test('/_espaces/en/') && langue.test('/en/modules/'));
	assert.ok(!langue.test('/fr/') && !langue.test('/enquete/') && !langue.test('/_espaces/'));
});

test('spaceLocations : pas de location = /, refus interne, un emplacement par client', () => {
	const loc = spaceLocations(clients);
	assert.ok(!loc.includes('location = / {'));
	assert.ok(loc.indexOf('error_page 403 /_refus/index.html;') < loc.indexOf('location'));
	assert.match(loc, /location = \/_refus\/index\.html \{\n {4}internal;/);
	assert.match(loc, /location \^~ \/_espaces\/ \{\n {4}if \(\$kb_aiguillage = refus\) \{ return 403; \}\n {4}if \(\$kb_aiguillage\) \{ return 302 \$kb_aiguillage; \}/);
	assert.match(loc, /location \^~ \/docaposte\/ \{\n {4}if \(\$kb_client_docaposte = 0\) \{ return 403; \}\n {4}error_page 403 \/_refus\/index\.html;\n {4}error_page 404 \/docaposte\/404\.html;/);
	assert.match(loc, /error_page 404 \/docaposte\/404\.html;/);
	assert.equal((loc.match(/Cache-Control "private, no-cache"/g) ?? []).length, 3);
});

test('interneGuard : collaborateurs seulement, client vers son espace', () => {
	assert.match(interneGuard(), /if \(\$kb_aiguillage = refus\) \{ return 403; \}\nif \(\$kb_aiguillage\) \{ return 302 \$kb_aiguillage; \}\n$/);
});

test('spacesPage FR et EN : version interne puis clients par identifiant ; refus sans nom', () => {
	const fr = spacesPage(clients, 'fr');
	assert.ok(fr.indexOf('href="/fr/"') < fr.indexOf('href="/docaposte/fr/"'));
	assert.ok(fr.indexOf('href="/docaposte/fr/"') < fr.indexOf('href="/mauritius-telecom/fr/"'));
	assert.match(fr, /Version interne LINAGORA/);
	assert.match(spacesPage(clients, 'en'), /href="\/mauritius-telecom\/en\/"/);
	const refus = refusalPage('https://academy.example');
	assert.ok(!refus.includes('Docaposte') && !refus.includes('Mauritius'));
});
