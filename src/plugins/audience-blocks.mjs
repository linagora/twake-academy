import { fileURLToPath } from 'node:url';
import { BLOCKS, blockAudience, currentBuild, isVisible } from '../config/audiences.mjs';
import { listClientIds } from '../config/clients.mjs';

/**
 * Plugin Sätteri (mdast) qui retire les blocs réservés (<Interne>…</Interne>,
 * <Client id="…">…</Client>) que le build courant ne publie pas.
 *
 * Le contenu disparaît avant la compilation : il n'est ni dans le HTML, ni dans
 * la table des matières (titres), ni dans l'index Pagefind, ni dans le JS.
 * Les composants vérifient aussi l'audience, par défense en profondeur.
 *
 * Le build échoue plutôt que de laisser passer un bloc qu'il ne sait pas retirer :
 * composant importé sous un autre nom, bloc écrit dans un fichier .md (où ce n'est
 * que du HTML brut, publié tel quel), <Client> sans id littéral ou d'un client inconnu.
 */
export function audienceBlocksPlugin(build = currentBuild(), clientIds = listClientIds()) {
	const names = Object.keys(BLOCKS);

	return ({ source, sourceFormat, fileURL }) => {
		const file = fileURL ? fileURLToPath(fileURL) : 'document';
		assertCanonicalUsage(source, sourceFormat, file, names);
		const prune = (node, ctx) => {
			if (!names.includes(node.name)) return;
			const id = node.name === 'Client' ? clientIdAttribute(node, file, clientIds) : undefined;
			if (!isVisible(blockAudience(node.name, id), build)) ctx.removeNode(node);
		};
		return {
			name: 'twake-audience-blocks',
			mdxJsxFlowElement: prune,
			mdxJsxTextElement: prune,
		};
	};
}

/** `id` d'un bloc <Client> : chaîne littérale, nom d'un dossier de clients/. */
function clientIdAttribute(node, file, clientIds) {
	const attribute = node.attributes?.find((item) => item.type === 'mdxJsxAttribute' && item.name === 'id');
	if (typeof attribute?.value !== 'string') {
		throw new Error(`${file} : <Client> demande un attribut id="<client>" écrit en toutes lettres.`);
	}
	if (!clientIds.includes(attribute.value)) {
		throw new Error(`${file} : <Client id="${attribute.value}"> : client inconnu (clients : ${clientIds.join(', ') || 'aucun'}).`);
	}
	return attribute.value;
}

function assertCanonicalUsage(source, sourceFormat, file, names) {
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
