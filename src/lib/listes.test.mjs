import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decorerPremierNiveau } from './listes.ts';

test('seuls les éléments de premier niveau sont décorés, dans l’ordre', () => {
	const html = '<ol><li><strong>A</strong><ul><li>a1</li><li>a2</li></ul></li><li>B</li></ol>';
	const { html: rendu, nombre } = decorerPremierNiveau(html, (i) => `[${i}]`);
	assert.equal(nombre, 2);
	assert.equal(rendu, '<ol><li>[0]<strong>A</strong><ul><li>a1</li><li>a2</li></ul></li><li>[1]B</li></ol>');
});
