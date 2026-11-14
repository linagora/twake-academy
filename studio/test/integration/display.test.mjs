import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { startXvfb, stopProcess, xauthFile } from '../../lib/display.mjs';

const run = promisify(execFile);

test('l’écran virtuel refuse un client sans le cookie et accepte le porteur du cookie', async () => {
	const xvfb = await startXvfb({ display: ':98' });
	try {
		await assert.rejects(run('xdotool', ['getdisplaygeometry'], { env: { ...process.env, DISPLAY: ':98', XAUTHORITY: '/dev/null' } }));
		const { stdout } = await run('xdotool', ['getdisplaygeometry'], { env: { ...process.env, DISPLAY: ':98', XAUTHORITY: xauthFile(':98') } });
		assert.equal(stdout.trim(), '1921 1081');
	} finally {
		await stopProcess(xvfb);
	}
});
