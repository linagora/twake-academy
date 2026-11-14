// studio/test/integration/recorder.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startXvfb, stopProcess } from '../../lib/display.mjs';
import { createRecorder } from '../../lib/recorder.mjs';

test('filme l’écran virtuel en 1920×1080, la durée correspond à l’instant de départ annoncé', async () => {
	const xvfb = await startXvfb({ display: ':98' });
	const file = join(await mkdtemp(join(tmpdir(), 'kb-rec-')), 'rush.mp4');
	const rec = createRecorder({ display: ':98', screen: { width: 1920, height: 1080 }, fps: 30, file });
	try {
		const t0 = await rec.start();
		assert.ok(t0 <= performance.now());
		await new Promise((r) => setTimeout(r, 2000));
		const attendu = (performance.now() - t0) / 1000; // de la première image à l'arrêt demandé
		await rec.stop();
		const [w, h, d] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'csv=p=0:nk=1', file]).toString().trim().split(/[\n,]/);
		assert.deepEqual([w, h], ['1920', '1080']);
		assert.ok(Math.abs(Number(d) - attendu) < 0.2, `durée ${d}, attendue ${attendu.toFixed(3)}`);
	} finally {
		await rec.stop();
		await stopProcess(xvfb);
	}
});

async function fauxFfmpeg(script) {
	const { chmod, writeFile } = await import('node:fs/promises');
	const bin = await mkdtemp(join(tmpdir(), 'kb-ffmpeg-'));
	await writeFile(join(bin, 'ffmpeg'), `#!/bin/sh\n${script}\n`);
	await chmod(join(bin, 'ffmpeg'), 0o755);
	return bin;
}

test('ffmpeg qui plante en cours de film : verifier() et stop() le signalent', async () => {
	const bin = await fauxFfmpeg('echo "frame=    1 fps=0.0" >&2; sleep 0.3; exit 1');
	const chemin = process.env.PATH;
	process.env.PATH = `${bin}:${chemin}`;
	try {
		const rec = createRecorder({ display: ':98', screen: { width: 1920, height: 1080 }, fps: 30, file: join(bin, 'rush.mp4') });
		await rec.start();
		await new Promise((r) => setTimeout(r, 800));
		assert.throws(() => rec.verifier(), /ffmpeg/);
		await assert.rejects(rec.stop(), /ffmpeg/);
	} finally {
		process.env.PATH = chemin;
	}
});

test('ffmpeg qui ignore l’arrêt : stop() le tue au bout du délai au lieu de bloquer la remise en état', async () => {
	const bin = await fauxFfmpeg('echo "frame=    1 fps=0.0" >&2; trap "" INT TERM; while true; do sleep 1; done');
	const chemin = process.env.PATH;
	process.env.PATH = `${bin}:${chemin}`;
	try {
		const rec = createRecorder({ display: ':98', screen: { width: 1920, height: 1080 }, fps: 30, file: join(bin, 'rush.mp4'), delaiArret: 500 });
		await rec.start();
		const debut = Date.now();
		await assert.rejects(rec.stop(), /ffmpeg/);
		assert.ok(Date.now() - debut < 3000, `${Date.now() - debut} ms`);
	} finally {
		process.env.PATH = chemin;
	}
});
