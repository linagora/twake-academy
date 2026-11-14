import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('login garde les cookies de session SSO quand on l’arrête par SIGTERM', async () => {
	const server = createServer((req, res) => {
		res.setHeader('Set-Cookie', 'sso=ouvert; Path=/'); // cookie de session : pas d'expiration
		res.end('<!doctype html><title>sso</title>');
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const secrets = await mkdtemp(join(tmpdir(), 'kb-secrets-'));
	const login = spawn(process.execPath, ['bin/login.mjs', `http://127.0.0.1:${server.address().port}/`], {
		cwd: join(import.meta.dirname, '..', '..'),
		env: { ...process.env, STUDIO_SECRETS_DIR: secrets, STUDIO_DISPLAY: ':98', STUDIO_VNC_PORT: '5998' },
		stdio: ['pipe', 'pipe', 'inherit'],
	});
	try {
		var sortie = '';
		for await (const chunk of login.stdout) if ((sortie += chunk).includes('Appuyez sur Entrée')) break;
		login.kill('SIGTERM');
		await once(login, 'exit');
		const fichier = join(secrets, 'session-cookies.json');
		assert.ok(existsSync(fichier), `session-cookies.json absent ; sortie de login :\n${sortie}`);
		const cookies = JSON.parse(await readFile(fichier, 'utf8'));
		assert.ok(cookies.some((c) => c.name === 'sso' && c.value === 'ouvert'));
	} finally {
		login.kill('SIGKILL');
		server.close();
	}
});
