import { test } from 'node:test';
import assert from 'node:assert/strict';
import { organizeModules, pagesSeules, rubriques } from './sidebar.ts';

const lien = (href, label, isCurrent = false) => ({ type: 'link', href, label, isCurrent, badge: undefined, attrs: {} });
const groupe = (label, entries) => ({ type: 'group', label, entries, collapsed: false, badge: undefined });
const modules = { '/fr/modules/mail/': { name: 'Twake Mail', rank: 1 }, '/fr/modules/space/': { name: 'Space', rank: 2 } };
const moduleAt = (href) => modules[href];

test('une page action dans un sous-dossier du module reste rangée sous le module', () => {
	const entrees = [
		groupe('mail', [groupe('message-absence', [lien('/fr/modules/mail/message-absence/', 'Activer un message d’absence')]), lien('/fr/modules/mail/', 'Twake Mail')]),
		groupe('space', [lien('/fr/modules/space/', 'Space')]),
	];
	const r = organizeModules(entrees, moduleAt, 'Présentation');
	assert.equal(r[0].type, 'group');
	assert.equal(r[0].label, 'Twake Mail');
	assert.deepEqual(r[0].entries.map((e) => [e.type, e.label]), [['link', 'Présentation'], ['link', 'Activer un message d’absence']]);
	assert.deepEqual([r[1].type, r[1].label], ['link', 'Space']);
});

test('un dossier qui ne contient qu’une page devient un lien au titre de la page, dans toute rubrique', () => {
	const entrees = [
		groupe('Technologies', [groupe('twake-iam', [lien('/fr/technologie/twake-iam/', 'Twake IAM')]), groupe('jmap', [lien('/fr/technologie/jmap/', 'JMAP'), lien('/fr/technologie/jmap/push/', 'Push')])]),
	];
	const [rubrique] = pagesSeules(entrees);
	assert.equal(rubrique.type, 'group');
	assert.equal(rubrique.label, 'Technologies');
	assert.deepEqual(rubrique.entries.map((e) => [e.type, e.label]), [['link', 'Twake IAM'], ['group', 'jmap']]);
});

test('une rubrique d’une seule page devient un lien direct, au nom de la rubrique', () => {
	const [guides] = rubriques([groupe('Guides', [lien('/fr/guides/', 'Tous les guides')])]);
	assert.equal(guides.type, 'lien');
	assert.equal(guides.label, 'Guides');
	assert.equal(guides.link.href, '/fr/guides/');
});

test('seule la rubrique de la page courante est ouverte', () => {
	const r = rubriques([
		groupe('Pourquoi Twake.ai', [lien('/fr/pourquoi-twake/enjeux/', 'Vos enjeux'), lien('/fr/pourquoi-twake/pour-qui/', 'Pour qui')]),
		groupe('Modules', [lien('/fr/modules/', 'Tous les modules'), groupe('Twake Mail', [lien('/fr/modules/mail/', 'Présentation'), lien('/fr/modules/mail/signatures/', 'Signatures', true)])]),
	]);
	assert.deepEqual(r.map((rubrique) => [rubrique.type, rubrique.label, rubrique.ouverte]), [
		['groupe', 'Pourquoi Twake.ai', false],
		['groupe', 'Modules', true],
	]);
});

test('une rubrique sans page (section interne du build public) disparaît', () => {
	const r = rubriques([groupe('Interne', [groupe('avant-vente', [])]), groupe('Guides', [lien('/fr/guides/', 'Tous les guides')])]);
	assert.deepEqual(r.map((rubrique) => rubrique.label), ['Guides']);
});

test('une page hors module se range après le module indiqué par rankAt', () => {
	const entrees = [
		groupe('Modules', [
			lien('/fr/modules/', 'Tous les modules'),
			groupe('applications-mobiles', [lien('/fr/modules/applications-mobiles/', 'Applications mobiles')]),
			groupe('mail', [lien('/fr/modules/mail/', 'Twake Mail')]),
			groupe('space', [lien('/fr/modules/space/', 'Space')]),
		]),
	];
	const rankAt = (href) => (href === '/fr/modules/applications-mobiles/' ? 1.5 : undefined);
	const [rubrique] = pagesSeules(organizeModules(entrees, moduleAt, 'Présentation', rankAt));
	assert.deepEqual(rubrique.entries.map((e) => e.label), ['Tous les modules', 'Twake Mail', 'Applications mobiles', 'Space']);
});
