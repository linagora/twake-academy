import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { chmod, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Connexion par VNC : celle du compte de Michel (le compte de démo se connecte par script).
test('login garde les cookies de session SSO quand on l’arrête par SIGTERM', async () => {
	const server = createServer((req, res) => {
		res.setHeader('Set-Cookie', 'sso=ouvert; Path=/'); // cookie de session : pas d'expiration
		res.end('<!doctype html><title>sso</title>');
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const secrets = await mkdtemp(join(tmpdir(), 'kb-secrets-'));
	const login = spawn(process.execPath, ['bin/login.mjs', `http://127.0.0.1:${server.address().port}/`], {
		cwd: join(import.meta.dirname, '..', '..'),
		env: { ...process.env, STUDIO_COMPTE: 'michel', STUDIO_SECRETS_DIR: secrets, STUDIO_DISPLAY: ':96', STUDIO_VNC_PORT: '5998' },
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

test('login ne passe jamais le mot de passe VNC en argument de commande (visible dans ps)', async () => {
	const secrets = await mkdtemp(join(tmpdir(), 'kb-secrets-'));
	const bin = await mkdtemp(join(tmpdir(), 'kb-bin-'));
	const journal = join(bin, 'argv.log');
	// x11vnc espion : note ses arguments puis lance le vrai.
	await writeFile(join(bin, 'x11vnc'), `#!/bin/sh\necho "$@" >> ${journal}\nexec /usr/bin/x11vnc "$@"\n`);
	await chmod(join(bin, 'x11vnc'), 0o755);
	const login = spawn(process.execPath, ['bin/login.mjs', 'about:blank'], {
		cwd: join(import.meta.dirname, '..', '..'),
		env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, STUDIO_COMPTE: 'michel', STUDIO_SECRETS_DIR: secrets, STUDIO_DISPLAY: ':96', STUDIO_VNC_PORT: '5998' },
		stdio: ['pipe', 'pipe', 'inherit'],
	});
	try {
		let sortie = '';
		for await (const chunk of login.stdout) if ((sortie += chunk).includes('Appuyez sur Entrée')) break;
		login.kill('SIGTERM');
		await once(login, 'exit');
		const password = (await readFile(join(secrets, 'vnc.password'), 'utf8')).trim();
		const argv = await readFile(journal, 'utf8');
		assert.ok(argv.includes('-rfbport'), 'x11vnc espion non appelé');
		assert.ok(!argv.includes(password), `mot de passe visible dans les arguments : ${argv}`);
	} finally {
		login.kill('SIGKILL');
	}
});
