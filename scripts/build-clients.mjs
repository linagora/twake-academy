#!/usr/bin/env node
// Construit les espaces clients : un build Astro par dossier de clients/ (dist/clients/<id>/).
// Voir docs/superpowers/specs/2026-11-21-espaces-clients-design.md.
//
// Usage : node scripts/build-clients.mjs [id…]   (sans argument : tous les clients)
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadClients } from '../src/config/clients.mjs';
import { accessLocations, accessMaps, refusalPage, spacesPage } from './lib/nginx-clients.mjs';
import { personas } from './lib/personas.mjs';

const clients = loadClients(); // valide toutes les configurations, groupes uniques compris
const asked = process.argv.slice(2);
const unknown = asked.filter((id) => !clients.some((client) => client.id === id));
if (unknown.length > 0) {
	console.error(`build:clients : client(s) inconnu(s) : ${unknown.join(', ')}. Clients : ${clients.map((c) => c.id).join(', ')}.`);
	process.exit(1);
}

for (const id of asked.length > 0 ? asked : clients.map((client) => client.id)) {
	console.log(`\n▶ Espace client ${id}`);
	const env = { ...process.env, KB_CLIENT: id };
	delete env.KB_AUDIENCE;
	const result = spawnSync('npx', ['astro', 'build'], { stdio: 'inherit', env });
	if (result.status !== 0) process.exit(result.status ?? 1);
}

// Configuration nginx et pages communes (toujours pour tous les clients).
const CONFIG = 'dist/clients-config';
const staffGroup = process.env.CLIENTS_STAFF_GROUP || 'linagora';
if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(staffGroup)) {
	console.error('CLIENTS_STAFF_GROUP invalide : lettres, chiffres et . _ : @ - seulement (ni espace, ni virgule, ni guillemet).');
	process.exit(1);
}
const publicSiteUrl = process.env.PUBLIC_SITE_URL || 'https://academy.twake.example';
mkdirSync(join(CONFIG, 'conf.d'), { recursive: true });
mkdirSync(join(CONFIG, 'snippets'), { recursive: true });
copyFileSync('deploy/nginx/clients.conf', join(CONFIG, 'conf.d', 'default.conf'));
writeFileSync(join(CONFIG, 'conf.d', 'acces-maps.conf'), accessMaps(clients, staffGroup));
writeFileSync(join(CONFIG, 'snippets', 'espaces.conf'), accessLocations(clients));
copyFileSync('deploy/nginx/security-headers.conf', join(CONFIG, 'snippets', 'security-headers.conf'));
writeFileSync(join(CONFIG, 'snippets', 'robots.conf'), 'add_header X-Robots-Tag "noindex, nofollow" always;\n');
writeFileSync(join(CONFIG, 'snippets', 'hsts.conf'), '# HSTS posé par le proxy TLS.\n');
mkdirSync('dist/clients/_espaces', { recursive: true });
writeFileSync('dist/clients/_espaces/index.html', spacesPage(clients));
mkdirSync('dist/clients/_refus', { recursive: true });
writeFileSync('dist/clients/_refus/index.html', refusalPage(publicSiteUrl));
const csp = spawnSync('node', ['scripts/csp.mjs', 'dist/clients', '--nginx'], { encoding: 'utf8' });
if (csp.status !== 0) {
	console.error(csp.stderr);
	process.exit(1);
}
writeFileSync(join(CONFIG, 'snippets', 'csp.conf'), csp.stdout);
// Personnes du simulateur de SSO (démonstration) ; contient les adresses des invités : dist/ n'est pas versionné.
writeFileSync(join(CONFIG, 'personas.json'), `${JSON.stringify(personas(clients, staffGroup), null, 2)}\n`);
console.log(`\nConfiguration nginx des espaces : ${CONFIG}/`);
