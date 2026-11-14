#!/usr/bin/env node
// Test de fuite (critère d'acceptation n° 1, voir docs/SPEC.md § 10).
//
// Usage : node scripts/check-leaks.mjs [dossier du build] [build]
//         (défaut : dist/public, build public)
//
// Échoue (code 1) si le build contient :
//   1. une chaîne sentinelle (HTML, JS, JSON, sitemap, index Pagefind décompressé…) ;
//   2. une page réservée à une autre audience, ou un lien vers elle (navigation, sitemap) ;
//   3. une phrase issue d'un bloc réservé (<Interne>…</Interne>) d'une page publiée.

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { slug as githubSlug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';
import { BLOCKS, BUILDS, DEFAULT_PAGE_AUDIENCE, isVisible } from '../src/config/audiences.mjs';

const SENTINELS = ['SENTINELLE-INTERNE-7f3a'];
const DOCS_DIR = 'src/content/docs';
const MIN_FRAGMENT_LENGTH = 24;

const distDir = process.argv[2] ?? 'dist/public';
const build = process.argv[3] ?? 'public';

if (!Object.hasOwn(BUILDS, build)) fail([`Build inconnu : ${build}`]);
if (!existsSync(distDir)) fail([`Dossier introuvable : ${distDir}. Lancez d'abord le build.`]);

// --- Sources ---------------------------------------------------------------

const walk = (dir) =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});

const pages = walk(DOCS_DIR)
	.filter((path) => /\.mdx?$/.test(path))
	.map((path) => {
		const source = readFileSync(path, 'utf8');
		const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
		const data = (match && parseYaml(match[1])) || {};
		const body = match ? match[2] : source;
		return {
			path,
			id: data.slug ?? pageId(path),
			audience: data.audience ?? DEFAULT_PAGE_AUDIENCE,
			body,
		};
	});

/** Même calcul que l'identifiant par défaut du loader glob d'Astro. */
function pageId(path) {
	const segments = relative(DOCS_DIR, path).replace(/\.mdx?$/, '').split(sep);
	if (segments.at(-1) === 'index') segments.pop();
	return segments.map((segment) => githubSlug(segment)).join('/');
}

const visiblePages = pages.filter((page) => isVisible(page.audience, build));
const hiddenPages = pages.filter((page) => !isVisible(page.audience, build));
const visibleIds = new Set(visiblePages.map((page) => page.id));
const locales = readdirSync(DOCS_DIR).filter((name) => statSync(join(DOCS_DIR, name)).isDirectory());

// Une page cachée peut ressortir en repli dans une autre langue : on vérifie toutes les langues.
const hiddenIds = new Set(
	hiddenPages.flatMap(({ id }) => {
		const [locale, ...rest] = id.split('/');
		if (!locales.includes(locale)) return [id];
		return locales.map((other) => [other, ...rest].join('/')).filter((other) => !visibleIds.has(other));
	})
);

const hiddenBlockNames = Object.entries(BLOCKS)
	.filter(([, audience]) => !isVisible(audience, build))
	.map(([name]) => name);

const blockFragments = visiblePages.flatMap((page) =>
	hiddenBlockNames.flatMap((name) =>
		[...page.body.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'g'))].flatMap(
			([, inner]) =>
				inner
					.split('\n')
					.map(stripMarkdown)
					.map(normalize)
					.filter((line) => line.length >= MIN_FRAGMENT_LENGTH)
					.map((text) => ({ text, page: page.path }))
		)
	)
);

// Garde-fou : un test qui ne teste rien doit échouer.
const problems = [];
for (const sentinel of SENTINELS) {
	if (!hiddenPages.some((page) => page.body.includes(sentinel))) {
		problems.push(`Sentinelle ${sentinel} absente de toute page cachée de ${DOCS_DIR} : test inopérant.`);
	}
	if (!blockFragments.some((fragment) => fragment.text.includes(normalize(sentinel)))) {
		problems.push(`Sentinelle ${sentinel} absente de tout bloc réservé d'une page publiée : test inopérant.`);
	}
}

// --- Build -----------------------------------------------------------------

const files = walk(distDir);

for (const id of hiddenIds) {
	const pageFile = join(distDir, id, 'index.html');
	if (existsSync(pageFile)) problems.push(`Page cachée construite : ${relative('.', pageFile)}`);
}

// Pages de test : jamais dans le sitemap, quel que soit le build.
for (const file of files.filter((path) => /sitemap.*\.xml$/.test(path))) {
	if (readFileSync(file, 'utf8').includes('/_tests/')) {
		problems.push(`Page de test listée dans ${relative('.', file)}`);
	}
}

const hiddenUrlPatterns = [...hiddenIds].flatMap((id) => [`/${id}/`, `/${id}"`, `/${id}#`, `/${id}<`]);

for (const file of files) {
	const where = relative('.', file);
	for (const text of readTexts(file)) {
		for (const sentinel of SENTINELS) {
			if (text.includes(sentinel)) problems.push(`Sentinelle ${sentinel} trouvée dans ${where}`);
		}
		for (const pattern of hiddenUrlPatterns) {
			if (text.includes(pattern)) problems.push(`Lien vers une page cachée (${pattern}) dans ${where}`);
		}
		const plain = normalize(file.endsWith('.html') ? htmlToText(text) : text);
		for (const fragment of blockFragments) {
			if (plain.includes(fragment.text)) {
				problems.push(`Texte d'un bloc réservé de ${fragment.page} trouvé dans ${where} : « ${fragment.text} »`);
			}
		}
	}
}

if (problems.length > 0) fail([...new Set(problems)]);

console.log(
	`check:leaks OK (${build}) — ${files.length} fichiers analysés, ` +
		`${hiddenIds.size} URL de pages cachées, ${blockFragments.length} phrases de blocs réservés, ` +
		`${SENTINELS.length} sentinelle(s).`
);

// --- Utilitaires -----------------------------------------------------------

/** Contenu texte d'un fichier, et sa version décompressée s'il est en gzip (index Pagefind). */
function readTexts(file) {
	const buffer = readFileSync(file);
	const texts = [buffer.toString('utf8')];
	if (buffer[0] === 0x1f && buffer[1] === 0x8b) {
		try {
			texts.push(gunzipSync(buffer).toString('utf8'));
		} catch {
			// Pas du gzip valide : le texte brut suffit.
		}
	}
	return texts;
}

function stripMarkdown(line) {
	return line
		.replace(/^\s*(#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s*)/, '')
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_`]/g, '')
		.trim();
}

function htmlToText(html) {
	return html
		.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<[^>]+>/g, '')
		.replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
		.replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
		.replace(/&nbsp;/g, ' ')
		.replace(/&quot;/g, '"')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');
}

/** Neutralise la typographie (guillemets, espaces insécables…) pour comparer source et HTML. */
function normalize(text) {
	return text
		.replace(/[‘’ʼ]/g, "'")
		.replace(/[“”«»]/g, '"')
		.replace(/…/g, '...')
		.replace(/[–—]/g, '-')
		.replace(/[  \s]+/g, ' ')
		.trim();
}

function fail(messages) {
	console.error(`check:leaks ÉCHEC (${build})`);
	for (const message of messages) console.error(`  - ${message}`);
	process.exit(1);
}
