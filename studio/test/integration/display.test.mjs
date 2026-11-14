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

test('startVnc refuse de démarrer si un autre programme écoute déjà sur le port VNC', async () => {
	const { createServer } = await import('node:net');
	const { mkdtemp, writeFile } = await import('node:fs/promises');
	const { tmpdir } = await import('node:os');
	const { join } = await import('node:path');
	const { startVnc } = await import('../../lib/display.mjs');
	const intrus = createServer().listen(5997, '127.0.0.1');
	await new Promise((r) => intrus.once('listening', r));
	const xvfb = await startXvfb({ display: ':98' });
	const passwordFile = join(await mkdtemp(join(tmpdir(), 'kb-vnc-')), 'vnc.password');
	await writeFile(passwordFile, 'secret12\n', { mode: 0o600 });
	try {
		await assert.rejects(startVnc({ display: ':98', port: 5997, passwordFile }), /5997/);
	} finally {
		intrus.close();
		await stopProcess(xvfb);
	}
});
