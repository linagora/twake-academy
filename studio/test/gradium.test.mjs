// studio/test/gradium.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createVoice, tts } from '../lib/gradium.mjs';

test('tts envoie la requête documentée et rend l’audio', async () => {
	let appel;
	const fetchImpl = async (url, init) => {
		appel = { url, init };
		return new Response(new Uint8Array([82, 73, 70, 70]), { status: 200, headers: { 'content-type': 'audio/wav' } });
	};
	const audio = await tts({ apiKey: 'gd_x', voiceId: 'v1', text: 'Bonjour', fetchImpl });
	assert.equal(appel.url, 'https://api.gradium.ai/api/speech/tts');
	assert.equal(appel.init.headers['x-api-key'], 'gd_x');
	assert.deepEqual(JSON.parse(appel.init.body), { text: 'Bonjour', voice_id: 'v1', output_format: 'wav', only_audio: true });
	assert.equal(audio.toString('latin1'), 'RIFF');
});

test('tts : une erreur HTTP remonte avec son message, sans la clé', async () => {
	const fetchImpl = async () => new Response('quota dépassé', { status: 429 });
	await assert.rejects(tts({ apiKey: 'gd_secret', voiceId: 'v1', text: 'x', fetchImpl }), (e) => /429/.test(e.message) && /quota/.test(e.message) && !e.message.includes('gd_secret'));
});

test('createVoice envoie le formulaire et rend l’uid', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-voix-'));
	const file = join(dir, 'echantillon.wav');
	await writeFile(file, 'RIFF');
	let form;
	const fetchImpl = async (url, init) => {
		assert.equal(url, 'https://api.gradium.ai/api/voices/');
		form = init.body;
		return new Response(JSON.stringify({ uid: 'voix-123', error: null }), { status: 201 });
	};
	assert.equal(await createVoice({ apiKey: 'k', file, name: 'Michel', language: 'fr', fetchImpl }), 'voix-123');
	assert.equal(form.get('language'), 'fr');
	assert.equal(form.get('name'), 'Michel');
	assert.equal(form.get('audio_file').name, 'echantillon.wav');
});

test('createVoice : réponse sans uid → erreur explicite', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-voix-'));
	const file = join(dir, 'e.wav');
	await writeFile(file, 'RIFF');
	const fetchImpl = async () => new Response(JSON.stringify({ uid: null, error: 'échantillon trop court' }), { status: 201 });
	await assert.rejects(createVoice({ apiKey: 'k', file, name: 'M', language: 'fr', fetchImpl }), /trop court/);
});
