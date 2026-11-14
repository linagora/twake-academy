import { fileURLToPath } from 'node:url';
import { BLOCKS, currentBuild, isVisible } from '../config/audiences.mjs';

/**
 * Plugin Sätteri (mdast) qui retire les blocs réservés (<Interne>…</Interne>)
 * que le build courant ne publie pas.
 *
 * Le contenu disparaît avant la compilation : il n'est ni dans le HTML, ni dans
 * la table des matières (titres), ni dans l'index Pagefind, ni dans le JS.
 * Le composant <Interne> vérifie aussi l'audience, par défense en profondeur.
 *
 * Le build échoue plutôt que de laisser passer un bloc qu'il ne sait pas retirer :
 * composant importé sous un autre nom, ou bloc écrit dans un fichier .md
 * (où ce n'est que du HTML brut, publié tel quel).
 */
export function audienceBlocksPlugin(build = currentBuild()) {
	const names = Object.keys(BLOCKS);
	const hidden = new Set(names.filter((name) => !isVisible(BLOCKS[name], build)));

	return ({ source, sourceFormat, fileURL }) => {
		assertCanonicalUsage(source, sourceFormat, fileURL, names);
		if (hidden.size === 0) return;
		const prune = (node, ctx) => {
			if (hidden.has(node.name)) ctx.removeNode(node);
		};
		return {
			name: 'twake-audience-blocks',
			mdxJsxFlowElement: prune,
			mdxJsxTextElement: prune,
		};
	};
}

function assertCanonicalUsage(source, sourceFormat, fileURL, names) {
	const file = fileURL ? fileURLToPath(fileURL) : 'document';
	for (const name of names) {
		if (sourceFormat !== 'mdx' && new RegExp(`<${name}[\\s>/]`).test(source)) {
			throw new Error(`${file} : <${name}> n'est possible que dans un fichier .mdx (renommez le fichier).`);
		}
		const imports = source.matchAll(
			new RegExp(`import\\s+([A-Za-z_$][\\w$]*)\\s+from\\s+['"][^'"]*/${name}\\.astro['"]`, 'g')
		);
		for (const [, local] of imports) {
			if (local !== name) {
				throw new Error(`${file} : importez ${name}.astro sous le nom « ${name} » (et non « ${local} »).`);
			}
		}
	}
}
