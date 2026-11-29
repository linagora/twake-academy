#!/usr/bin/env node
// Test de fuite de l'index MCP (règle n° 1 : rien d'interne dans le public).
//
//   node mcp/scripts/check-index.mjs [dist/mcp] [dist/public]
//
// 1. Chaque page de l'index est une page du build public (dist/public/<chemin>/index.html), hors pages
//    de test, avec des liens du site public et des vidéos YouTube seulement.
// 2. Tout le texte de l'index (chaque chaîne, à chaque niveau) est recopié, page par page, dans un dossier
//    au gabarit d'un build (<langue>/<chemin>/index.html), puis passé à scripts/check-leaks.mjs comme un
//    build public : mêmes marqueurs et même méthode (sentinelles, URL des pages cachées, phrases des blocs
//    <Interne>, pages cachées, noms des clients).
// 3. Témoin : le même contrôle doit échouer sur une page interne et la sentinelle ; sinon le test ne teste rien.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_PAR_DEFAUT } from '../src/config.mjs';
import { estExclue } from '../src/extraction.mjs';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
/** Sentinelle et page interne de test (docs/SPEC.md § 10, scripts/check-leaks.mjs). */
const SENTINELLE = 'SENTINELLE-INTERNE-7f3a';
const PAGE_INTERNE = 'fr/_tests/fuite';

const [dossierIndex = 'dist/mcp', dist = 'dist/public'] = process.argv.slice(2).map((chemin) => resolve(chemin));
const site = new URL(process.env.PUBLIC_SITE_URL || SITE_PAR_DEFAUT).origin;
const problemes = [];

// Garde-fous : le témoin et la sentinelle existent toujours dans les sources et dans check-leaks.
if (!readFileSync(join(RACINE, 'scripts/check-leaks.mjs'), 'utf8').includes(SENTINELLE)) echouer([`${SENTINELLE} absente de scripts/check-leaks.mjs : témoin à mettre à jour.`]);
if (!existsSync(join(RACINE, 'src/content/docs', `${PAGE_INTERNE}.mdx`))) echouer([`Page interne de test absente : src/content/docs/${PAGE_INTERNE}.mdx`]);

const index = JSON.parse(readFileSync(join(dossierIndex, 'index.json'), 'utf8'));

// --- 1. Provenance -----------------------------------------------------------
if (index.site !== site) problemes.push(`Site de l'index : ${index.site}, attendu : ${site}`);
for (const langue of ['fr', 'en']) {
	if (index.pages.filter((page) => page.langue === langue).length < 10) problemes.push(`Moins de 10 pages en ${langue} : index incomplet ?`);
}
const prefixeYoutube = /^https:\/\/www\.youtube\.com\/(watch\?v=|playlist\?list=)[\w-]+$/;
for (const page of index.pages) {
	if (page.url !== `${site}${page.chemin}`) problemes.push(`URL hors du site public : ${page.url}`);
	if (estExclue(page.chemin)) problemes.push(`Page de test dans l'index : ${page.chemin}`);
	if (!existsSync(join(dist, page.chemin, 'index.html'))) problemes.push(`Page absente du build public : ${page.chemin}`);
	for (const section of page.sections) if (!section.url.startsWith(page.url)) problemes.push(`Lien de section hors de sa page : ${section.url}`);
	for (const video of page.videos) if (!prefixeYoutube.test(video.lien)) problemes.push(`Lien de vidéo inattendu : ${video.lien}`);
	if (page.playlist && !prefixeYoutube.test(page.playlist)) problemes.push(`Lien de playlist inattendu : ${page.playlist}`);
}
for (const passage of index.passages) {
	if (!index.pages[passage.page]?.sections[passage.section]) problemes.push(`Passage sans page ni section : ${JSON.stringify(passage).slice(0, 120)}`);
}

// --- 2. Contenu, par check-leaks -----------------------------------------------
const copie = mkdtempSync(join(tmpdir(), 'twake-academy-mcp-'));
try {
	const passagesParPage = Map.groupBy(index.passages, (passage) => passage.page);
	index.pages.forEach((page, numero) => ecrirePage(copie, page.chemin, [page, passagesParPage.get(numero) ?? []]));
	const { pages: _p, passages: _q, ...reste } = index;
	ecrirePage(copie, '/_index/', reste);
	const resultat = checkLeaks(copie);
	if (resultat.status !== 0) problemes.push(`check-leaks a trouvé du contenu interne dans l'index :\n${resultat.sortie}`);

	// --- 3. Témoin -----------------------------------------------------------------
	const temoin = join(copie, 'temoin');
	ecrirePage(temoin, `/${PAGE_INTERNE}/`, { url: `${site}/${PAGE_INTERNE}/`, texte: `Bloc interne ${SENTINELLE}` });
	const controle = checkLeaks(temoin);
	if (controle.status === 0 || !controle.sortie.includes(SENTINELLE) || !controle.sortie.includes(PAGE_INTERNE)) {
		problemes.push('Témoin non détecté par check-leaks (sentinelle et page interne) : le test de l’index est inopérant.');
	}
} finally {
	rmSync(copie, { recursive: true, force: true });
}

if (problemes.length > 0) echouer(problemes);
console.log(`check:mcp OK — ${index.pages.length} pages, ${index.passages.length} passages, ${index.pages.reduce((n, page) => n + page.videos.length, 0)} vidéos : rien d'interne, témoin détecté.`);

// --- Utilitaires -----------------------------------------------------------------

/** Toutes les chaînes d'une valeur JSON, à tous les niveaux. */
function chaines(valeur) {
	if (typeof valeur === 'string') return [valeur];
	if (Array.isArray(valeur)) return valeur.flatMap(chaines);
	if (valeur && typeof valeur === 'object') return Object.values(valeur).flatMap(chaines);
	return [];
}

function echapper(texte) {
	return texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Page au gabarit d'un build : une chaîne par paragraphe, échappée (check-leaks lit le texte du HTML). */
function ecrirePage(dossier, chemin, valeur) {
	const cible = join(dossier, chemin, 'index.html');
	mkdirSync(dirname(cible), { recursive: true });
	writeFileSync(cible, `<!doctype html>\n${chaines(valeur).map((texte) => `<p>${echapper(texte)}</p>`).join('\n')}\n`);
}

function checkLeaks(dossier) {
	const resultat = spawnSync(process.execPath, ['scripts/check-leaks.mjs', dossier, 'public'], { cwd: RACINE, encoding: 'utf8' });
	return { status: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}`.trim() };
}

function echouer(messages) {
	console.error('check:mcp ÉCHEC');
	for (const message of messages) console.error(`  - ${message}`);
	process.exit(1);
}
