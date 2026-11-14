// studio/lib/gradium.mjs
// Client REST Gradium (https://docs.gradium.ai) : synthèse vocale et clonage de voix.
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const API = 'https://api.gradium.ai/api';

async function echec(res, quoi) {
	return new Error(`Gradium ${quoi} : HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
}

export async function tts({ apiKey, voiceId, text, fetchImpl = fetch }) {
	const res = await fetchImpl(`${API}/speech/tts`, {
		method: 'POST',
		headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json' },
		body: JSON.stringify({ text, voice_id: voiceId, output_format: 'wav', only_audio: true }),
	});
	if (!res.ok) throw await echec(res, 'synthèse');
	return Buffer.from(await res.arrayBuffer());
}

export async function createVoice({ apiKey, file, name, language, fetchImpl = fetch }) {
	const form = new FormData();
	form.set('audio_file', new Blob([await readFile(file)]), basename(file));
	form.set('name', name);
	form.set('language', language);
	const res = await fetchImpl(`${API}/voices/`, { method: 'POST', headers: { 'x-api-key': apiKey }, body: form });
	if (!res.ok) throw await echec(res, 'clonage');
	const json = await res.json();
	if (!json.uid) throw new Error(`Gradium clonage : ${json.error ?? 'réponse sans identifiant de voix'}`);
	return json.uid;
}
