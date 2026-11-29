#!/usr/bin/env node
// Construit l'index texte du serveur MCP à partir du build public (sans vecteurs : voir vectoriser.mjs).
//
//   node mcp/scripts/construire-index.mjs [dist/public] [dist/mcp]
//
// URL du site : PUBLIC_SITE_URL, sinon https://twake-academy.twake.app.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { construireIndex } from '../src/extraction.mjs';
import { SITE_PAR_DEFAUT } from '../src/config.mjs';

const [dist = 'dist/public', sortie = 'dist/mcp'] = process.argv.slice(2);
const site = process.env.PUBLIC_SITE_URL || SITE_PAR_DEFAUT;
const index = construireIndex(dist, { site });
mkdirSync(sortie, { recursive: true });
writeFileSync(join(sortie, 'index.json'), JSON.stringify(index));
const parLangue = Object.groupBy(index.pages, (page) => page.langue);
const videos = index.pages.reduce((total, page) => total + page.videos.length, 0);
console.log(
	`Index MCP : ${index.pages.length} pages (${Object.entries(parLangue).map(([langue, pages]) => `${langue} ${pages.length}`).join(', ')}), ` +
		`${index.passages.length} passages, ${videos} vidéos → ${join(sortie, 'index.json')} (${index.site})`
);
