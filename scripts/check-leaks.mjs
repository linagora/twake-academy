#!/usr/bin/env node
// Test de fuite (critère d'acceptation n° 1, voir docs/SPEC.md § 10 ; espaces clients :
// docs/superpowers/specs/2026-11-21-espaces-clients-design.md).
//
// Usage : node scripts/check-leaks.mjs [dossier du build] [build]   (défaut : dist/public, public)
//         node scripts/check-leaks.mjs --clients                     (chaque dist/clients/<id>/)
//
// Échoue (code 1) si un build contient :
//   1. une sentinelle d'une audience qu'il ne publie pas (HTML, JS, JSON, sitemap, index Pagefind
//      décompressé…), ou ne contient pas la sentinelle de ses propres contenus réservés ;
//   2. une page réservée à une autre audience ou d'un module non souscrit, ou un lien vers elle ;
//   3. une phrase d'un bloc réservé (<Interne>, <Client>) ou d'une page réservée d'un autre client ;
//   4. le nom ou le logo d'un autre client, ou l'adresse d'une personne invitée (invites.local.yml).

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { audiencesOf, blockAudience, clientIdOf, isVisible } from '../src/config/audiences.mjs';
import { CLIENTS_DIR, citeCommePartenaire, excludedFromClient, listClientIds, loadClient } from '../src/config/clients.mjs';
import { DEFAULT_LOCALE } from '../src/config/locales.mjs';
import { DOCS_DIR, isShown, listClientPages, listPages, readInvites, walk } from './lib/content.mjs';
import { isClientExcludedRedirect } from './lib/client-redirect.mjs';

/** Sentinelles : chaîne → audience de la page et du bloc réservés qui la portent. */
const SENTINELS = {
	'SENTINELLE-INTERNE-7f3a': 'interne',
	'SENTINELLE-CLIENT-DOCAPOSTE-2c9d': 'client:docaposte',
	'SENTINELLE-CLIENT-MAURITIUS-8e41': 'client:mauritius-telecom',
};
const MIN_FRAGMENT_LENGTH = 24;
const BLOCK_PATTERN = /<(Interne|Client)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;

// --- Sources ---------------------------------------------------------------

const clients = listClientIds().map((id) => loadClient(id));
const commonPages = listPages();
const clientPages = clients.flatMap((client) => listClientPages(client.id));
const allPages = [...commonPages, ...clientPages];
const locales = readdirSync(DOCS_DIR).filter((name) => statSync(join(DOCS_DIR, name)).isDirectory());
const audienceOfBlock = (name, attributes = '') => blockAudience(name, /\bid="([^"]+)"/.exec(attributes)?.[1]);
/** Tous les blocs réservés d'un texte, y compris les blocs imbriqués. */
function extractBlocks(text, page) {
	return [...text.matchAll(BLOCK_PATTERN)].flatMap(([, name, attributes, inner]) => [
		{ page, audience: audienceOfBlock(name, attributes), inner },
		...extractBlocks(inner, page),
	]);
}
/** Retire les blocs cachés (entièrement) et, dans les blocs visibles, les blocs cachés imbriqués. */
function stripHiddenBlocks(text, build) {
	return text.replace(BLOCK_PATTERN, (whole, name, attributes, inner) =>
		isVisible(audienceOfBlock(name, attributes), build) ? whole.replace(inner, () => stripHiddenBlocks(inner, build)) : ''
	);
}
const blocks = allPages.flatMap((page) => extractBlocks(page.body, page));
const invites = clients.flatMap((client) => readInvites(client.id)).map((person) => person.email.toLowerCase());

// Garde-fou : un test qui ne teste rien doit échouer.
const guard = [];
for (const [sentinel, audience] of Object.entries(SENTINELS)) {
	if (!allPages.some((page) => page.audience === audience && page.body.includes(sentinel))) {
		guard.push(`Sentinelle ${sentinel} absente de toute page d'audience ${audience} : test inopérant.`);
	}
	if (!blocks.some((block) => block.audience === audience && block.inner.includes(sentinel))) {
		guard.push(`Sentinelle ${sentinel} absente de tout bloc réservé d'audience ${audience} : test inopérant.`);
	}
}
if (guard.length > 0) fail('sources', guard);

// --- Builds ----------------------------------------------------------------

if (process.argv[2] === '--clients') {
	const ids = clients.map((client) => client.id).filter((id) => existsSync(join('dist/clients', id)));
	if (ids.length === 0) fail('--clients', ['Aucun espace client dans dist/clients/ : lancez d’abord npm run build:clients.']);
	for (const id of ids) report(`client:${id}`, checkBuild(join('dist/clients', id), `client:${id}`));
} else {
	const build = process.argv[3] ?? 'public';
	report(build, checkBuild(process.argv[2] ?? 'dist/public', build));
}

function checkBuild(distDir, build) {
	audiencesOf(build); // échoue sur un build inconnu
	if (!existsSync(distDir)) return { problems: [`Dossier introuvable : ${distDir}. Lancez d'abord le build.`] };
	const client = clients.find((item) => item.id === clientIdOf(build));
	if (clientIdOf(build) && !client) return { problems: [`Client inconnu : ${clientIdOf(build)}`] };
	const problems = [];

	const visiblePages = allPages.filter((page) => isShown(page, build, client));
	// Pages servies : les pages visibles, et leur repli (Starlight) dans les langues sans traduction.
	const servedIds = new Set(
		visiblePages.flatMap(({ id }) => {
			const [locale, ...rest] = id.split('/');
			return locale === DEFAULT_LOCALE ? locales.map((other) => [other, ...rest].join('/')) : [id];
		})
	);
	const hiddenIds = new Set(
		allPages
			.filter((page) => !isShown(page, build, client))
			.flatMap(({ id }) => {
				const [locale, ...rest] = id.split('/');
				if (!locales.includes(locale)) return [id];
				return locales.map((other) => [other, ...rest].join('/'));
			})
			.filter((id) => !servedIds.has(id))
	);

	// Phrases réservées : blocs cachés des pages publiées, pages réservées des autres clients
	// (sauf les lignes qui figurent aussi dans le contenu publié du build).
	const hiddenBlock = (block) => !isVisible(block.audience, build);
	const visibleText = normalize(
		visiblePages
			.map((page) => stripHiddenBlocks(page.body, build))
			.map((body) => body.split('\n').map(stripMarkdown).join('\n'))
			.join('\n')
	);
	const fragments = [
		...blocks.filter((block) => servedIds.has(block.page.id) && hiddenBlock(block)).flatMap((block) => toFragments(block.inner, block.page.path)),
		...clientPages
			.filter((page) => !isVisible(page.audience, build))
			.flatMap((page) => toFragments(page.body, page.path))
			.filter((fragment) => !visibleText.includes(fragment.text)),
		// Pages communes cachées mais servies par le repli de langue de Starlight.
		...commonPages
			.filter((page) => !isShown(page, build, client) && servedIds.has(page.id))
			.flatMap((page) => toFragments(page.body, page.path))
			.filter((fragment) => !visibleText.includes(fragment.text)),
	];

	const otherClients = clients.filter((other) => other.id !== client?.id);
	// Le nom d'un autre client n'est permis que sur les pages publiques qui le citent comme partenaire (client.yml).
	const names = otherClients.flatMap((other) =>
		[...new Set([...Object.values(other.nom), other.id])].filter((name) => name.length >= 3).map((name) => ({ name, needle: name.toLowerCase(), other }))
	);
	const logoHashes = new Map(
		otherClients.filter((other) => other.logo).map((other) => [sha256(readFileSync(join(CLIENTS_DIR, other.id, other.logo))), other.id])
	);
	const forbidden = Object.entries(SENTINELS).filter(([, audience]) => !isVisible(audience, build)).map(([sentinel]) => sentinel);
	const required = Object.entries(SENTINELS).filter(([, audience]) => isVisible(audience, build)).map(([sentinel]) => sentinel);

	for (const sentinel of forbidden) {
		const covered = blocks.some((block) => block.inner.includes(sentinel) && !isVisible(block.audience, build) && servedIds.has(block.page.id));
		if (!covered) problems.push(`Sentinelle ${sentinel} : aucun bloc réservé caché dans une page publiée par ce build : test inopérant.`);
	}

	const files = walk(distDir);
	// Les seules redirections autorisées concernent des pages publiques écartées par
	// la configuration du client. Leur HTML doit correspondre exactement au modèle Astro.
	const redirects = new Set();
	if (client) for (const page of commonPages) {
		if (!isVisible(page.audience, build) || !excludedFromClient(page, client) || !hiddenIds.has(page.id)) continue;
		const file = join(distDir, page.id, 'index.html');
		if (existsSync(file) && isClientExcludedRedirect(readFileSync(file, 'utf8'), client.id, page.id, process.env.CLIENTS_SITE_URL)) redirects.add(file);
	}
	for (const id of hiddenIds) {
		const pageFile = join(distDir, id, 'index.html');
		if (existsSync(pageFile) && !redirects.has(pageFile)) problems.push(`Page cachée construite : ${relative('.', pageFile)}`);
	}
	// Fichiers PowerPoint (gabarit, diapos fixes, présentations) : seulement dans le build interne.
	if (!isVisible('interne', build)) {
		for (const file of files.filter((path) => path.endsWith('.pptx'))) problems.push(`Fichier PowerPoint dans le build ${build} : ${relative('.', file)}`);
	}
	// Pages de test : jamais dans le sitemap, quel que soit le build.
	for (const file of files.filter((path) => /sitemap.*\.xml$/.test(path))) {
		if (readFileSync(file, 'utf8').includes('/_tests/')) problems.push(`Page de test listée dans ${relative('.', file)}`);
	}

	const hiddenUrlPatterns = [...hiddenIds].flatMap((id) => [`/${id}/`, `/${id}"`, `/${id}#`, `/${id}<`]);
	const found = new Set();
	for (const file of files) {
		const where = relative('.', file);
		const inBuild = relative(distDir, file).split(sep).join('/');
		const buffer = readFileSync(file);
		// Empreinte : couvre les logos SVG copiés tels quels ; les logos PNG, transformés par Astro,
		// sont couverts par leur texte alternatif (alt = nom du client, voir Brand.astro), donc par
		// le contrôle des noms et identifiants ci-dessous.
		if (logoHashes.has(sha256(buffer))) problems.push(`Logo du client ${logoHashes.get(sha256(buffer))} dans ${where}`);
		for (const text of readTexts(buffer)) {
			for (const sentinel of required) if (text.includes(sentinel)) found.add(sentinel);
			for (const sentinel of forbidden) if (text.includes(sentinel)) problems.push(`Sentinelle ${sentinel} trouvée dans ${where}`);
			// Le modèle Astro affiche le chemin source dans le texte de la redirection.
			// Aucun autre fichier ne bénéficie de cette exception stricte.
			if (!redirects.has(file)) for (const pattern of hiddenUrlPatterns) if (text.includes(pattern)) problems.push(`Lien vers une page cachée (${pattern}) dans ${where}`);
			const raw = text.toLowerCase();
			for (const email of invites) if (raw.includes(email)) problems.push(`Adresse d'une personne invitée dans ${where}`);
			for (const { name, needle, other } of names) {
				if (raw.includes(needle) && !citeCommePartenaire(other, inBuild)) problems.push(`Nom ou identifiant du client « ${name} » dans ${where}`);
			}
			const plain = normalize(file.endsWith('.html') ? htmlToText(text) : text);
			for (const fragment of fragments) {
				if (plain.includes(fragment.text)) problems.push(`Texte réservé de ${fragment.page} trouvé dans ${where} : « ${fragment.text} »`);
			}
		}
	}
	for (const sentinel of required) {
		if (!found.has(sentinel)) problems.push(`Sentinelle ${sentinel} absente du build : le contenu réservé n'a pas été publié.`);
	}

	return { problems, stats: `${files.length} fichiers analysés, ${hiddenIds.size} URL de pages cachées, ${fragments.length} phrases réservées, ${forbidden.length} sentinelle(s) interdite(s)` };
}

function report(build, { problems, stats }) {
	if (problems.length > 0) {
		console.error(`check:leaks ÉCHEC (${build})`);
		for (const message of [...new Set(problems)]) console.error(`  - ${message}`);
		process.exitCode = 1;
	} else {
		console.log(`check:leaks OK (${build}) — ${stats}.`);
	}
}

// --- Utilitaires -----------------------------------------------------------

function toFragments(markdown, page) {
	return markdown
		.split('\n')
		.map(stripMarkdown)
		.map(normalize)
		.filter((line) => line.length >= MIN_FRAGMENT_LENGTH)
		.map((text) => ({ text, page }));
}

function sha256(buffer) {
	return createHash('sha256').update(buffer).digest('hex');
}

/** Contenu texte d'un fichier, et sa version décompressée s'il est en gzip (index Pagefind). */
function readTexts(buffer) {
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
		.replace(/[  \s]+/g, ' ')
		.trim();
}

function fail(what, messages) {
	console.error(`check:leaks ÉCHEC (${what})`);
	for (const message of messages) console.error(`  - ${message}`);
	process.exit(1);
}
