#!/usr/bin/env node
// Liens internes cassés dans un build statique.
//
// Usage : node scripts/check-links.mjs <dossier du build>
// Vérifie chaque href/src interne des pages HTML (liens absolus « /… » et relatifs).

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, posix } from 'node:path';

const distDir = process.argv[2];
if (!distDir || !existsSync(distDir)) {
	console.error(`check:links : dossier introuvable (${distDir}). Lancez d'abord le build.`);
	process.exit(1);
}

const walk = (dir) =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});

// Adresses servies par le proxy d'authentification (oauth2-proxy), pas par le site statique.
const PROXY_PREFIXES = ['/oauth2/'];

const pages = walk(distDir).filter((path) => path.endsWith('.html'));
const broken = [];

for (const file of pages) {
	const html = readFileSync(file, 'utf8');
	const pageUrl = '/' + relative(distDir, file).split(/[\\/]/).join('/').replace(/index\.html$/, '');
	for (const [, , link] of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
		if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(link)) continue; // externe, protocole ou ancre
		const path = decodeURI(link.split(/[?#]/)[0]);
		if (!path) continue;
		const target = path.startsWith('/') ? path : posix.join(posix.dirname(pageUrl + 'x'), path);
		if (PROXY_PREFIXES.some((prefix) => target.startsWith(prefix))) continue;
		if (!resolves(target)) broken.push(`${relative('.', file)} → ${link}`);
	}
}

function resolves(urlPath) {
	const local = join(distDir, urlPath);
	if (urlPath.endsWith('/')) return existsSync(join(local, 'index.html'));
	return (
		(existsSync(local) && statSync(local).isFile()) ||
		existsSync(join(local, 'index.html')) ||
		existsSync(`${local}.html`)
	);
}

if (broken.length > 0) {
	console.error(`check:links ÉCHEC — ${broken.length} lien(s) cassé(s) :`);
	for (const line of [...new Set(broken)]) console.error(`  - ${line}`);
	process.exit(1);
}
console.log(`check:links OK — ${pages.length} pages analysées (${distDir}).`);
