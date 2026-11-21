#!/usr/bin/env node
// Construit les espaces clients : un build Astro par dossier de clients/ (dist/clients/<id>/).
// Voir docs/superpowers/specs/2026-11-21-espaces-clients-design.md.
//
// Usage : node scripts/build-clients.mjs [id…]   (sans argument : tous les clients)
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadClients } from '../src/config/clients.mjs';
import { accessMaps, interneGuard, refusalPage, spaceLocations, spacesPage } from './lib/nginx-clients.mjs';
import { comptesDemo, personas } from './lib/personas.mjs';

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

// Configuration nginx du site connecté et pages communes (toujours pour tous les clients).
const CONFIG = 'dist/clients-config';
const staffGroup = process.env.CLIENTS_STAFF_GROUP || 'linagora';
const staffEmailDomain = process.env.STAFF_EMAIL_DOMAIN || 'linagora.com';
if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(staffGroup)) {
	console.error('CLIENTS_STAFF_GROUP invalide : lettres, chiffres et . _ : @ - seulement (ni espace, ni virgule, ni guillemet).');
	process.exit(1);
}
if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(staffEmailDomain)) {
	console.error('STAFF_EMAIL_DOMAIN invalide : un nom de domaine (lettres, chiffres, points, tirets).');
	process.exit(1);
}
const publicSiteUrl = process.env.PUBLIC_SITE_URL || 'https://academy.twake.example';
for (const dir of ['conf.d', 'snippets', 'comptes']) mkdirSync(join(CONFIG, dir), { recursive: true });
writeFileSync(join(CONFIG, 'conf.d', 'acces-maps.conf'), accessMaps(clients, { staffGroup, staffEmailDomain }));
writeFileSync(join(CONFIG, 'snippets', 'espaces-interne.conf'), spaceLocations(clients));
writeFileSync(join(CONFIG, 'snippets', 'garde-interne.conf'), interneGuard());
mkdirSync('dist/clients/_espaces/en', { recursive: true });
writeFileSync('dist/clients/_espaces/index.html', spacesPage(clients, 'fr'));
writeFileSync('dist/clients/_espaces/en/index.html', spacesPage(clients, 'en'));
mkdirSync('dist/clients/_refus', { recursive: true });
writeFileSync('dist/clients/_refus/index.html', refusalPage(publicSiteUrl));
// Démonstration (simulateur) : personnes et table des comptes ; contiennent les adresses des invités : dist/ n'est pas versionné.
const liste = personas(clients, { staffGroup, staffEmailDomain });
writeFileSync(join(CONFIG, 'personas.json'), `${JSON.stringify(liste, null, 2)}\n`);
writeFileSync(join(CONFIG, 'comptes', 'comptes.conf'), comptesDemo(liste));
console.log(`\nConfiguration nginx du site connecté : ${CONFIG}/`);
