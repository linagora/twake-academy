import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./image.astro', import.meta.url), 'utf8');

// Le navigateur interprète les attributs pattern avec le mode Unicode « v ».
function browserPattern(name) {
	const input = source.match(new RegExp(`<input name="${name}"[^>]*>`))?.[0];
	assert.ok(input, `Champ ${name} absent`);
	const pattern = input.match(/pattern="([^"]+)"/)?.[1];
	assert.ok(pattern, `Validation ${name} absente`);
	return new RegExp(`^(?:${pattern})$`, 'v');
}

test('les chemins proposés pour le bloc Image respectent le format du client', () => {
	const pattern = browserPattern('fichier');
	for (const value of ['media/illustration.svg', 'media/guide-1.png', 'media/mon.image.webp']) assert.match(value, pattern);
	for (const value of ['illustration.svg', 'media/../logo.svg', 'media/image.pdf', 'media/mon fichier.png']) assert.doesNotMatch(value, pattern);
});

test('les identifiants de lien proposés pour le bloc Image respectent le schéma', () => {
	const pattern = browserPattern('lien');
	for (const value of ['guide', 'guide-mail', 'guide2']) assert.match(value, pattern);
	for (const value of ['Guide', 'guide_mail', 'guide mail', '-guide']) assert.doesNotMatch(value, pattern);
});
