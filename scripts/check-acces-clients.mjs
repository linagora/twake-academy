#!/usr/bin/env node
// Contrôle d'accès des espaces clients (prototype) : lance le simulateur de SSO et nginx
// (deploy/docker-compose.clients-demo.yml), puis vérifie les codes de réponse.
// Demande Docker et un `npm run build:clients` préalable : hors de `npm run check`.
//
// Usage : npm run check:acces-clients      (VPS : KB_DOCKER="sudo docker" npm run check:acces-clients)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DOCKER = (process.env.KB_DOCKER ?? 'docker').split(' ');
const COMPOSE = ['compose', '-f', 'deploy/docker-compose.clients-demo.yml'];
const BASE = 'http://127.0.0.1:4330';
const M = 'mauritius-telecom';
const D = 'docaposte';

const docker = (...args) => spawnSync(DOCKER[0], [...DOCKER.slice(1), ...COMPOSE, ...args], { stdio: 'inherit' });

if (!existsSync('dist/clients-config/personas.json') || !existsSync(join('dist/clients', D)) || !existsSync(join('dist/clients', M))) {
	console.error('check:acces-clients : lancez d’abord npm run build:clients.');
	process.exit(1);
}
const asset = readdirSync(join('dist/clients', D, '_astro')).find((name) => /\.(js|css)$/.test(name));

if (docker('up', '-d').status !== 0) {
	console.error('check:acces-clients : docker compose up a échoué.');
	process.exit(1);
}

const problems = [];
let total = 0;
try {
	await waitFor(`${BASE}/oauth2/sign_in`);
	const expect = async (persona, path, status, { location, headers = {} } = {}) => {
		total += 1;
		const response = await fetch(BASE + path, {
			redirect: 'manual',
			headers: { ...(persona ? { Cookie: `kb_persona=${persona}` } : {}), ...headers },
		});
		const where = response.headers.get('location');
		if (response.status !== status || (location && where !== location)) {
			problems.push(
				`${persona ?? 'anonyme'} ${path} : attendu ${status}${location ? ` → ${location}` : ''}, obtenu ${response.status}${where ? ` → ${where}` : ''}`
			);
		}
	};

	await expect(undefined, `/${M}/fr/`, 302, { location: '/oauth2/sign_in' });
	await expect(M, `/${M}/fr/`, 200);
	await expect(M, `/${M}/fr/mon-espace/`, 200);
	await expect(M, `/${D}/fr/`, 403);
	await expect(M, `/${D}/_astro/${asset}`, 403);
	await expect(M, `/${D}/pagefind/pagefind.js`, 403);
	await expect(M, '/_espaces/', 403);
	await expect(M, '/', 302, { location: `/${M}/fr/` });
	await expect(M, `/${D}/fr/`, 403, { headers: { 'X-Forwarded-Groups': `${D},linagora` } });
	await expect(D, `/${D}/fr/`, 200);
	await expect(D, `/${M}/fr/`, 403);
	await expect('linagora', `/${M}/fr/`, 200);
	await expect('linagora', `/${D}/fr/`, 200);
	await expect('linagora', '/_espaces/', 200);
	await expect('linagora-equipe', `/${M}/fr/`, 200);
	await expect('linagora-equipe', '/_espaces/', 200);
	await expect(M, '/inexistant/fr/', 403);
	await expect(M, `/${M}/fr/page-inexistante/`, 404);
	await expect('linagora', '/', 302, { location: '/_espaces/' });
	await expect('inconnu', `/${M}/fr/`, 403);
	await expect('inconnu', '/', 403);
} finally {
	docker('down');
}

if (problems.length > 0) {
	console.error(`check:acces-clients ÉCHEC — ${problems.length} réponse(s) inattendue(s) :`);
	for (const problem of problems) console.error(`  - ${problem}`);
	process.exit(1);
}
console.log(`check:acces-clients OK — ${total} réponses conformes.`);

async function waitFor(url, timeoutMs = 30_000) {
	const end = Date.now() + timeoutMs;
	while (Date.now() < end) {
		try {
			if ((await fetch(url)).ok) return;
		} catch {
			// pas encore prêt
		}
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	throw new Error(`${url} injoignable après ${timeoutMs / 1000} s.`);
}
