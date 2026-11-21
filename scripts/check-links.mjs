#!/usr/bin/env node
// Liens internes cassés dans un build statique.
//
// Usage : node scripts/check-links.mjs <dossier du build> [--base /<id>]
//         node scripts/check-links.mjs --clients   (chaque dist/clients/<id>/, préfixe /<id>)
// Vérifie chaque href/src interne des pages HTML (liens absolus « /… » et relatifs). Avec un
// préfixe, un lien absolu qui sort du préfixe est cassé (il ne mènerait pas dans l'espace).

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, posix } from 'node:path';

// Adresses servies par le proxy d'authentification (oauth2-proxy), pas par le site statique.
// Adresses servies par oauth2-proxy, ou par nginx hors des builds (page de choix des espaces).
const PROXY_PREFIXES = ['/oauth2/', '/_espaces/'];

const walk = (dir) =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});

const targets =
	process.argv[2] === '--clients'
		? (existsSync('dist/clients') ? readdirSync('dist/clients') : [])
				.filter((name) => !name.startsWith('_') && statSync(join('dist/clients', name)).isDirectory())
				.map((id) => ({ distDir: join('dist/clients', id), base: `/${id}` }))
		: [{ distDir: process.argv[2], base: process.argv[3] === '--base' ? process.argv[4] : '' }];

if (targets.length === 0) {
	console.error('check:links : aucun espace client dans dist/clients/. Lancez d’abord npm run build:clients.');
	process.exit(1);
}

for (const { distDir, base } of targets) {
	if (!distDir || !existsSync(distDir)) {
		console.error(`check:links : dossier introuvable (${distDir}). Lancez d'abord le build.`);
		process.exit(1);
	}
	const { pages, broken } = checkLinks(distDir, base);
	if (broken.length > 0) {
		console.error(`check:links ÉCHEC — ${broken.length} lien(s) cassé(s) :`);
		for (const line of [...new Set(broken)]) console.error(`  - ${line}`);
		process.exitCode = 1;
	} else {
		console.log(`check:links OK — ${pages} pages analysées (${distDir}${base ? `, préfixe ${base}` : ''}).`);
	}
}

function checkLinks(distDir, base) {
	const pages = walk(distDir).filter((path) => path.endsWith('.html'));
	const broken = [];
	for (const file of pages) {
		const html = readFileSync(file, 'utf8');
		const pageUrl = `${base}/` + relative(distDir, file).split(/[\\/]/).join('/').replace(/index\.html$/, '');
		for (const [, , link] of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
			if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(link)) continue; // externe, protocole ou ancre
			const path = decodeURI(link.split(/[?#]/)[0]);
			if (!path) continue;
			const target = path.startsWith('/') ? path : posix.join(posix.dirname(pageUrl + 'x'), path);
			if (PROXY_PREFIXES.some((prefix) => target.startsWith(prefix))) continue;
			const local = !base ? target : target === base || target.startsWith(`${base}/`) ? target.slice(base.length) || '/' : undefined;
			if (local === undefined || !resolves(distDir, local)) broken.push(`${relative('.', file)} → ${link}`);
		}
	}
	return { pages: pages.length, broken };
}

function resolves(distDir, urlPath) {
	const local = join(distDir, urlPath);
	if (urlPath.endsWith('/')) return existsSync(join(local, 'index.html'));
	return (
		(existsSync(local) && statSync(local).isFile()) ||
		existsSync(join(local, 'index.html')) ||
		existsSync(`${local}.html`)
	);
}
