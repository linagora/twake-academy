import { test } from 'node:test';
import assert from 'node:assert/strict';
import { organizeModules, pagesSeules } from './sidebar.ts';

const lien = (href, label) => ({ type: 'link', href, label, isCurrent: false, badge: undefined, attrs: {} });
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
