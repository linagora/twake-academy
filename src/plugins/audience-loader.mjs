import { glob } from 'astro/loaders';
import { docsLoader } from '@astrojs/starlight/loaders';
import { DEFAULT_PAGE_AUDIENCE, clientIdOf, currentBuild, isVisible } from '../config/audiences.mjs';
import { CLIENTS_DIR, clientPageId, inClientModules, loadClient } from '../config/clients.mjs';
import { pageModuleKey } from '../lib/module-pages.mjs';
import { scopedStore } from './scoped-store.mjs';
import { pageRescue } from '../config/rescue.mjs';

/**
 * Loader Starlight qui ne garde que les pages visibles dans le build courant.
 *
 * Une page écartée n'entre jamais dans la collection : pas de route, pas d'entrée
 * de barre latérale, pas d'indexation Pagefind, pas de sitemap, pas de module MDX
 * compilé. C'est la première barrière contre les fuites (voir scripts/check-leaks.mjs).
 *
 * Espace client (build `client:<id>`) : les pages des modules non souscrits sont écartées,
 * et les pages réservées de clients/<id>/docs/ entrent sous `<langue>/mon-espace/`.
 * Seul le dossier de ce client est lu.
 */
export function audienceDocsLoader() {
	const base = docsLoader();
	return {
		name: 'twake-audience-docs-loader',
		async load(context) {
			const build = currentBuild();
			const clientId = clientIdOf(build);
			const client = clientId ? loadClient(clientId) : undefined;
			const visible = (entry) =>
				pageRescue(entry.id) && isVisible(entry.data?.audience ?? DEFAULT_PAGE_AUDIENCE, build) &&
				(!client || inClientModules(pageModuleKey(entry), client));

			// Le cache de contenu peut provenir d'un autre build (dev puis dev:public) :
			// on purge d'abord les entrées qui ne doivent pas exister ici.
			for (const [id, entry] of context.store.entries()) {
				if (!visible(entry)) context.store.delete(id);
			}

			await base.load({ ...context, store: scopedStore(context.store, { build, visible, clientPages: false }) });

			if (client) {
				const pages = glob({
					base: `${CLIENTS_DIR}/${client.id}/docs`,
					pattern: '**/[^_]*.{md,mdx}',
					generateId: ({ entry, data }) => {
						if (data.audience !== undefined) {
							throw new Error(
								`${CLIENTS_DIR}/${client.id}/docs/${entry} : retirez « audience: » (une page réservée est toujours celle du client).`
							);
						}
						return clientPageId(entry);
					},
				});
				await pages.load({ ...context, store: scopedStore(context.store, { build, visible, clientPages: true }) });
			}
		},
	};
}
