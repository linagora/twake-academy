import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isHiddenSidebarPath } from './sidebar-sections.mjs';

test('la recherche exclut uniquement les chemins des rubriques masquées', () => {
	assert.equal(isHiddenSidebarPath('technologie/twake-iam', ['technologies']), true);
	assert.equal(isHiddenSidebarPath('faq', ['technologies']), false);
	assert.equal(isHiddenSidebarPath('modules/mail', ['modules']), true);
	assert.equal(isHiddenSidebarPath('modules-complementaires', ['modules']), false);
	assert.equal(isHiddenSidebarPath('guides/connexion', []), false);
});
