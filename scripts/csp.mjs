#!/usr/bin/env node
// Politique de sécurité du contenu (CSP) d'un build statique.
//
// Usage : node scripts/csp.mjs <dossier du build> [--nginx]
//   sans option : affiche la politique ;
//   --nginx     : affiche la ligne `add_header` à inclure dans nginx (deploy/nginx/).
//
// Scripts : uniquement ceux du site ('self') et les scripts en ligne du build, par empreinte
// SHA-256 calculée ici. 'wasm-unsafe-eval' : moteur WebAssembly de la recherche Pagefind.
// Styles : 'unsafe-inline' reste nécessaire pour les attributs style (icônes Starlight,
// couleurs des modules), que les empreintes ne couvrent pas de façon fiable.
// Cadres : seulement le lecteur youtube-nocookie.com, chargé au clic.

import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { walk } from './lib/content.mjs';

const [distDir, mode] = process.argv.slice(2);
if (!distDir || !existsSync(distDir)) {
	console.error(`csp : dossier introuvable (${distDir}).`);
	process.exit(1);
}

const hashes = new Set();
for (const file of walk(distDir).filter((path) => path.endsWith('.html'))) {
	const html = readFileSync(file, 'utf8');
	for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
		if (/\bsrc=/.test(attrs) || /type="application\/(ld\+)?json"/.test(attrs) || body.trim() === '') continue;
		hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
	}
}

const policy = [
	"default-src 'self'",
	`script-src 'self' 'wasm-unsafe-eval' ${[...hashes].sort().join(' ')}`.trim(),
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data:",
	"font-src 'self'",
	"connect-src 'self'",
	'frame-src https://www.youtube-nocookie.com',
	"worker-src 'self'",
	"manifest-src 'self'",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
].join('; ');

if (mode === '--nginx') {
	console.log(`# Généré par scripts/csp.mjs (${hashes.size} script(s) en ligne). Ne pas modifier à la main.`);
	console.log(`add_header Content-Security-Policy "${policy}" always;`);
} else {
	console.log(policy);
}
