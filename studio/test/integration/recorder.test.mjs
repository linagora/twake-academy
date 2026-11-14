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
