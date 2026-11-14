// studio/test/voice.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { synthesizeSteps, voiceFileName } from '../lib/voice.mjs';

test('voiceFileName dépend de la voix et du texte', () => {
	assert.equal(voiceFileName('v1', 'Bonjour'), voiceFileName('v1', 'Bonjour'));
	assert.notEqual(voiceFileName('v1', 'Bonjour'), voiceFileName('v2', 'Bonjour'));
	assert.match(voiceFileName('v1', 'Bonjour'), /^voix-[0-9a-f]{12}\.wav$/);
});

test('synthétise les étapes qui ont une voix, une seule fois grâce au cache', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-voix-'));
	let appels = 0;
	const fauxTts = async () => (appels++, Buffer.from('RIFF'));
	const duration = async () => 1.25;
	const steps = [{ id: 'a', voix: 'Ouvrez.' }, { id: 'b' }, { id: 'c', voix: 'Activez.' }];
	const r1 = await synthesizeSteps({ steps, voiceId: 'v1', apiKey: 'k', dir, tts: fauxTts, duration });
	const r2 = await synthesizeSteps({ steps, voiceId: 'v1', apiKey: 'k', dir, tts: fauxTts, duration });
	assert.deepEqual(Object.keys(r1), ['a', 'c']);
	assert.equal(r1.a.duree, 1.25);
	assert.deepEqual(r1, r2);
	assert.equal(appels, 2);
	assert.equal((await readdir(dir)).length, 2);
});

test('diction : le texte prononcé peut différer du sous-titre (prononciation)', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-voix-'));
	const textes = [];
	const fauxTts = async ({ text }) => (textes.push(text), Buffer.from('RIFF'));
	const r = await synthesizeSteps({ steps: [{ id: 'a', voix: 'Cliquez sur Sauvegarder.', diction: 'Cliquez sur Sauvegardé.' }], voiceId: 'v1', apiKey: 'k', dir, tts: fauxTts, duration: async () => 1 });
	assert.deepEqual(textes, ['Cliquez sur Sauvegardé.']);
	assert.equal(r.a.fichier, voiceFileName('v1', 'Cliquez sur Sauvegardé.'));
});
