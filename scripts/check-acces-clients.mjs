#!/usr/bin/env node
// Contrôle d'accès des espaces clients : construit l'image interne de production, lance le simulateur
// de SSO devant elle (deploy/docker-compose.clients-demo.yml), puis vérifie les codes de réponse.
// Demande Docker et un `npm run build:clients` préalable : hors de `npm run check`.
//
// Usage : npm run check:acces-clients      (VPS : KB_DOCKER="sudo docker" npm run check:acces-clients)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DOCKER = (process.env.KB_DOCKER ?? 'docker').split(' ');
const COMPOSE = ['compose', '-f', 'deploy/docker-compose.clients-demo.yml'];
const BASE = 'http://127.0.0.1:4330';
const IMAGE = 'twake-academy-interne:demo';
const M = 'mauritius-telecom';
const D = 'docaposte';

const docker = (...args) => spawnSync(DOCKER[0], [...DOCKER.slice(1), ...COMPOSE, ...args], { stdio: 'inherit' });

const exigés = [
	'dist/clients-config/personas.json',
	'dist/clients-config/comptes/comptes.conf',
	join('dist/clients', D, '_astro'),
	join('dist/clients', M),
	'dist/interne/_astro',
];
if (exigés.some((chemin) => !existsSync(chemin))) {
	console.error('check:acces-clients : lancez d’abord npm run build:interne et npm run build:clients.');
	process.exit(1);
}
const premierAsset = (dossier) => readdirSync(dossier).find((name) => /\.(js|css)$/.test(name));
const clientAsset = premierAsset(join('dist/clients', D, '_astro'));
const interneAsset = premierAsset('dist/interne/_astro');

// Image de production de la version interne (version interne + espaces clients).
const build = spawnSync(
	DOCKER[0],
	[
		...DOCKER.slice(1),
		'build', '-q', '-f', 'deploy/Dockerfile',
		'--build-arg', 'KB_AUDIENCE=interne',
		'--build-arg', `INTERNAL_SITE_URL=${BASE}`,
		'--build-arg', 'PUBLIC_SITE_URL=https://academy.twake.example',
		'-t', IMAGE, '.',
	],
	{ stdio: ['ignore', 'ignore', 'inherit'] }
);
if (build.status !== 0) {
	console.error('check:acces-clients : la construction de l’image interne a échoué.');
	process.exit(1);
}
const test = spawnSync(DOCKER[0], [...DOCKER.slice(1), 'run', '--rm', IMAGE, 'nginx', '-t'], { stdio: 'inherit' });
if (test.status !== 0) {
	console.error('check:acces-clients : nginx -t a échoué dans l’image interne.');
	process.exit(1);
}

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

	await expect(undefined, '/fr/', 302, { location: '/oauth2/sign_in' });
	// Collaborateur par adresse (SSO).
	await expect('linagora', '/', 302, { location: '/fr/' });
	await expect('linagora', '/fr/', 200);
	await expect('linagora', `/_astro/${interneAsset}`, 200);
	await expect('linagora', '/_espaces/', 200);
	await expect('linagora', '/_espaces/en/', 200);
	await expect('linagora', '/pagefind/pagefind.js', 200);
	await expect('linagora', `/${D}/fr/`, 200);
	await expect('linagora', `/${M}/fr/`, 200);
	// Collaborateur par groupe.
	await expect('linagora-equipe', '/_espaces/', 200);
	await expect('linagora-equipe', `/${M}/fr/`, 200);
	// Compte client Mauritius Telecom.
	await expect(M, '/', 302, { location: `/${M}/fr/` });
	await expect(M, '/fr/', 302, { location: `/${M}/fr/` });
	await expect(M, `/_astro/${interneAsset}`, 302, { location: `/${M}/fr/` });
	await expect(M, '/_espaces/', 302, { location: `/${M}/fr/` });
	// Langue de l'aiguillage : celle de la page d'où l'on vient.
	await expect(M, '/_espaces/en/', 302, { location: `/${M}/en/` });
	await expect(M, '/en/', 302, { location: `/${M}/en/` });
	await expect(M, '/pagefind/pagefind.js', 302, { location: `/${M}/fr/` });
	await expect(M, `/${M}/fr/`, 200);
	await expect(M, `/${M}/fr/mon-espace/`, 200);
	await expect(M, `/${D}/fr/`, 403);
	await expect(M, `/${D}/_astro/${clientAsset}`, 403);
	await expect(M, `/${D}/pagefind/pagefind.js`, 403);
	await expect(M, `/${D}/fr/`, 403, { headers: { 'X-Forwarded-Email': 'pirate@linagora.com', 'X-Forwarded-Groups': `${D},linagora` } });
	// Compte client Docaposte.
	await expect(D, `/${D}/fr/`, 200);
	await expect(D, `/${M}/fr/`, 403);
	// Identifiant de plus de 60 caractères : nginx démarre (map_hash_bucket_size) et aiguille.
	await expect('docaposte-long', '/_espaces/', 302, { location: `/${D}/fr/` });
	// Personne sans compte ni adresse collaborateur.
	await expect('inconnu', '/fr/', 403);
	await expect('inconnu', '/', 403);
	await expect('inconnu', `/_astro/${interneAsset}`, 403);
	await expect('inconnu', '/pagefind/pagefind.js', 403);
	await expect('inconnu', '/_sante', 204);
	await expect('inconnu', '/_espaces/', 403);
	await expect('inconnu', `/${D}/fr/`, 403);
	await expect('inconnu', '/inexistant/fr/', 403);
	// Session SSO (adresse hors domaine collaborateurs) dont l'identifiant est celui d'un compte Docaposte : jamais lue comme compte.
	await expect('sso-homonyme', `/${D}/fr/`, 403);
	await expect('sso-homonyme', '/_espaces/', 403);
	await expect('sso-homonyme', '/fr/', 403);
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
