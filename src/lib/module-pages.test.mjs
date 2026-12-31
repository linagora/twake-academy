import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleActionPages, moduleKeyOfPath, pageModuleKey, splitId } from './module-pages.mjs';

const page = (id, data = {}) => ({ id, data: { sidebar: {}, ...data } });

test('splitId sépare la langue du chemin', () => {
	assert.deepEqual(splitId('fr/modules/mail/message-absence'), { locale: 'fr', path: 'modules/mail/message-absence' });
	assert.deepEqual(splitId('en'), { locale: 'en', path: '' });
});

test('moduleKeyOfPath lit le dossier modules/<clé>/', () => {
	assert.equal(moduleKeyOfPath('modules/mail/message-absence'), 'mail');
	assert.equal(moduleKeyOfPath('modules/mail'), 'mail');
	assert.equal(moduleKeyOfPath('modules/bureautique/coediter'), 'office');
	assert.equal(moduleKeyOfPath('modules'), undefined);
	assert.equal(moduleKeyOfPath('guides/mail'), undefined);
});

test('moduleActionPages retrouve les guides OnlyOffice dans le dossier bureautique', () => {
	const pages = [page('fr/modules/bureautique', { module: 'office' }), page('fr/modules/bureautique/coediter')];
	assert.deepEqual(moduleActionPages(pages, 'fr', 'office').map((item) => item.path), ['modules/bureautique/coediter']);
});

test('pageModuleKey : frontmatter d’abord, dossier ensuite', () => {
	assert.equal(pageModuleKey(page('fr/modules/mail', { module: 'mail' })), 'mail');
	assert.equal(pageModuleKey(page('fr/modules/mail/message-absence')), 'mail');
	assert.equal(pageModuleKey(page('fr/guides/demarrer')), undefined);
});

test('moduleActionPages : pages du dossier sauf la page du module, triées par ordre', () => {
	const pages = [
		page('fr/modules/mail', { module: 'mail' }),
		page('fr/modules/mail/signatures', { sidebar: { order: 3 } }),
		page('fr/modules/mail/message-absence', { sidebar: { order: 5 } }),
		page('fr/modules/mail/delegation', { sidebar: { order: 1 } }),
		page('fr/modules/drive/partager', {}),
	];
	assert.deepEqual(
		moduleActionPages(pages, 'fr', 'mail').map((a) => a.path),
		['modules/mail/delegation', 'modules/mail/signatures', 'modules/mail/message-absence']
	);
});

test('moduleActionPages : traduction si elle existe, sinon page française, sans doublon', () => {
	const pages = [
		page('en/modules/mail/delegation', { title: 'Delegate' }),
		page('fr/modules/mail/delegation', { title: 'Déléguer' }),
		page('fr/modules/mail/message-absence', { title: 'Absence' }),
	];
	const titles = moduleActionPages(pages, 'en', 'mail').map((a) => a.page.data.title);
	assert.deepEqual(titles.sort(), ['Absence', 'Delegate']);
});
