import { BLOCKS, currentBuild, isVisible } from '../config/audiences.mjs';

/**
 * Plugin Sätteri (mdast) qui retire les blocs réservés (<Interne>…</Interne>)
 * que le build courant ne publie pas.
 *
 * Le contenu disparaît avant la compilation : il n'est ni dans le HTML, ni dans
 * la table des matières (titres), ni dans l'index Pagefind, ni dans le JS.
 * Le composant <Interne> vérifie aussi l'audience, par défense en profondeur.
 */
export function audienceBlocksPlugin(build = currentBuild()) {
	const hidden = new Set(
		Object.entries(BLOCKS)
			.filter(([, audience]) => !isVisible(audience, build))
			.map(([name]) => name)
	);
	const prune = (node, ctx) => {
		if (hidden.has(node.name)) ctx.removeNode(node);
	};
	return {
		name: 'twake-audience-blocks',
		mdxJsxFlowElement: prune,
		mdxJsxTextElement: prune,
	};
}
