import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';

// Les fragments Pagefind sont compressés. Les examiner aussi après décompression.
const roots = ['dist/public', 'dist/interne', 'dist/clients', 'dist/mcp'];
const markers = [
	{ label: 'route du catalogue', pattern: /(?:\/|%2f)templates(?:\/|%2f|[?#"'\s<]|$)/i },
	{ label: 'interface du catalogue', pattern: /twake-templates-sidebar|Documentation Templates|Rubriques et liens du panneau en YAML/i },
	{ label: 'galerie du catalogue', pattern: /modeles-accueil|preview-language|yaml-mode/i },
	{ label: 'formulaire du catalogue', pattern: /(?:id|for)=["'](?:(?:hero|navbar|sidebar|footer|floating|block|modules)-config|image-form)["']/i },
	{ label: 'éditeur du catalogue', pattern: /hero-yaml-error|footer-yaml-error|template-search/i },
	{ label: 'modèle de démonstration', pattern: /Espace documentaire ciblé|Espace documentaire complet|Aperçu des composants en français/i },
];
let count = 0;
const problems = [];
async function scan(root, directory = root) {
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === 'templates') problems.push(`${path} : dossier du catalogue`);
			await scan(root, path);
		} else if (entry.isFile()) {
			count++;
			const parts = relative(root, path).split(sep);
			if (parts.some((part) => /^templates\.(?:html?|js|mjs)$/i.test(part))) problems.push(`${path} : fichier du catalogue`);
			const bytes = await readFile(path);
			const contents = [bytes.toString('utf8')];
			if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
				try { contents.push(gunzipSync(bytes).toString('utf8')); }
				catch { problems.push(`${path} : fichier gzip illisible`); }
			}
			for (const { label, pattern } of markers) {
				if (contents.some((text) => pattern.test(text))) problems.push(`${path} : ${label}`);
			}
		}
	}
}
try {
	for (const root of roots) await scan(root);
} catch (error) {
	console.error(`Vérification impossible : ${error.message}`);
	process.exitCode = 1;
}
if (problems.length) {
	console.error(`Catalogue détecté dans les builds :\n${problems.join('\n')}`);
	process.exitCode = 1;
} else if (!process.exitCode) {
	console.log(`Catalogue Templates absent des builds et index : ${count} fichiers vérifiés.`);
}
