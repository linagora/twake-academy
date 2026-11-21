import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadClient } from '../../src/config/clients.mjs';
import { listClientPages, publishedIds, readInvites } from './content.mjs';

test('listClientPages : identifiants mon-espace et audience du client', () => {
	const pages = listClientPages('mauritius-telecom');
	assert.deepEqual(pages.map((page) => page.id).sort(), ['en/mon-espace', 'fr/mon-espace']);
	assert.ok(pages.every((page) => page.audience === 'client:mauritius-telecom'));
	assert.deepEqual(listClientPages('inexistant'), []);
});

test('publishedIds : modules souscrits et pages réservées du seul client', () => {
	const ids = publishedIds('client:mauritius-telecom', loadClient('mauritius-telecom'));
	assert.ok(ids.has('fr/modules/mail'));
	assert.ok(ids.has('fr/mon-espace'));
	assert.ok(!ids.has('fr/modules/drive'));
	assert.ok(!ids.has('fr/avant-vente'));
});

test('publishedIds : ni page réservée ni contenu client hors des espaces', () => {
	const ids = publishedIds('public');
	assert.ok(ids.has('fr/modules/drive'));
	assert.ok(![...ids].some((id) => id.includes('mon-espace')));
});

test('readInvites : liste de { nom, email }, vide sans fichier', () => {
	const dir = mkdtempSync(join(tmpdir(), 'kb-invites-'));
	mkdirSync(join(dir, 'exemple'));
	assert.deepEqual(readInvites('exemple', dir), []);
	writeFileSync(join(dir, 'exemple', 'invites.local.yml'), '- { nom: Prénom Nom, email: prenom.nom@exemple.example }\n');
	assert.deepEqual(readInvites('exemple', dir), [{ nom: 'Prénom Nom', email: 'prenom.nom@exemple.example' }]);
	writeFileSync(join(dir, 'exemple', 'invites.local.yml'), '- prenom.nom@exemple.example\n');
	assert.throws(() => readInvites('exemple', dir), /\{ nom, email \}/);
});
