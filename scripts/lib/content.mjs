// Lecture des pages sources (src/content/docs) hors d'Astro : scripts de vérification
// et intégrations de build.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { slug as githubSlug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';
import { DEFAULT_PAGE_AUDIENCE, isVisible } from '../../src/config/audiences.mjs';
import { CLIENTS_DIR, clientPageId, inClientModules } from '../../src/config/clients.mjs';
import { pageModuleKey } from '../../src/lib/module-pages.mjs';
import { pageRescue } from '../../src/config/rescue.mjs';

export const DOCS_DIR = 'src/content/docs';

/** Fichiers d'un dossier, récursivement. */
export function walk(dir) {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});
}

/** Même calcul que l'identifiant par défaut du loader glob d'Astro. */
export function pageId(path, docsDir = DOCS_DIR) {
	const segments = relative(docsDir, path).replace(/\.mdx?$/, '').split(sep);
	if (segments.at(-1) === 'index') segments.pop();
	return segments.map((segment) => githubSlug(segment)).join('/');
}

/** Pages Markdown/MDX : chemin, identifiant, audience, frontmatter et corps. */
export function listPages(docsDir = DOCS_DIR) {
	return walk(docsDir)
		.filter((path) => /\.mdx?$/.test(path) && !path.split(sep).some((part) => part.startsWith('_') && /\.mdx?$/.test(part)))
		.map((path) => {
			const source = readFileSync(path, 'utf8');
			const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
			const data = (match && parseYaml(match[1])) || {};
			return {
				path,
				id: data.slug ?? pageId(path, docsDir),
				audience: data.audience ?? DEFAULT_PAGE_AUDIENCE,
				data,
				body: match ? match[2] : source,
			};
		});
}

/** Même règle que src/plugins/audience-loader.mjs : audience publiée, et module souscrit dans un espace client. */
export function isShown(page, build, client) {
	return pageRescue(page.id) && isVisible(page.audience, build) && (!client || inClientModules(pageModuleKey({ id: page.id, data: page.data }), client));
}

/** Pages réservées d'un client (clients/<id>/docs/) : identifiant `<langue>/mon-espace/…`, audience `client:<id>`. */
export function listClientPages(id, clientsDir = CLIENTS_DIR) {
	const docsDir = join(clientsDir, id, 'docs');
	if (!existsSync(docsDir)) return [];
	return listPages(docsDir).map((page) => ({
		...page,
		id: clientPageId(relative(docsDir, page.path)),
		audience: `client:${id}`,
	}));
}

/** Identifiants des pages publiées par un build (pages réservées du client comprises). */
export function publishedIds(build, client) {
	const pages = [...listPages(), ...(client ? listClientPages(client.id) : [])];
	return new Set(pages.filter((page) => isShown(page, build, client)).map((page) => page.id));
}

/** Personnes invitées d'un client (clients/<id>/invites.local.yml, ignoré par Git) ; [] sans fichier. */
export function readInvites(id, clientsDir = CLIENTS_DIR) {
	const file = join(clientsDir, id, 'invites.local.yml');
	if (!existsSync(file)) return [];
	const list = parseYaml(readFileSync(file, 'utf8')) ?? [];
	if (!Array.isArray(list) || list.some((person) => typeof person?.nom !== 'string' || typeof person?.email !== 'string')) {
		throw new Error(`${file} : liste de { nom, email } attendue.`);
	}
	return list.map(({ nom, email }) => ({ nom, email }));
}
