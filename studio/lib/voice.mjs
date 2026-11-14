// studio/lib/voice.mjs
// Voix d'un scénario : un fichier WAV par étape, mis en cache par (voix, texte), avec sa durée.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { tts as gradiumTts } from './gradium.mjs';

export const voiceFileName = (voiceId, text) => `voix-${createHash('sha256').update(`${voiceId}\n${text}`).digest('hex').slice(0, 12)}.wav`;

export async function audioDuration(file) {
	const { stdout } = await promisify(execFile)('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
	return Math.round(Number(stdout.trim()) * 1000) / 1000;
}

export async function synthesizeSteps({ steps, voiceId, apiKey, dir, tts = gradiumTts, duration = audioDuration }) {
	await mkdir(dir, { recursive: true });
	const result = {};
	for (const step of steps) {
		if (!step.voix) continue;
		const texte = step.diction ?? step.voix; // diction : orthographe adaptée à la prononciation, le sous-titre garde voix
		const fichier = voiceFileName(voiceId, texte);
		const path = join(dir, fichier);
		if (!existsSync(path)) await writeFile(path, await tts({ apiKey, voiceId, text: texte }));
		result[step.id] = { fichier, duree: await duration(path) };
	}
	return result;
}
