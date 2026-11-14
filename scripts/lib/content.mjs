// Lecture des pages sources (src/content/docs) hors d'Astro : scripts de vérification
// et intégrations de build.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { slug as githubSlug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';
import { DEFAULT_PAGE_AUDIENCE } from '../../src/config/audiences.mjs';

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
