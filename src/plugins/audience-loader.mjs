import { docsLoader } from '@astrojs/starlight/loaders';
import { DEFAULT_PAGE_AUDIENCE, currentBuild, isVisible } from '../config/audiences.mjs';
import { sansDiaposHorsInterne } from '../lib/presentation/audience.mjs';

/**
 * Loader Starlight qui ne garde que les pages visibles dans le build courant.
 *
 * Une page écartée n'entre jamais dans la collection : pas de route, pas d'entrée
 * de barre latérale, pas d'indexation Pagefind, pas de sitemap, pas de module MDX
 * compilé. C'est la première barrière contre les fuites (voir scripts/check-leaks.mjs).
 */
export function audienceDocsLoader() {
	const base = docsLoader();
	return {
		name: 'twake-audience-docs-loader',
		async load(context) {
			const build = currentBuild();
			const visible = (data) => isVisible(data?.audience ?? DEFAULT_PAGE_AUDIENCE, build);

			// Le cache de contenu peut provenir d'un autre build (dev puis dev:public) :
			// on purge d'abord les entrées qui ne doivent pas exister ici.
			for (const [id, entry] of context.store.entries()) {
				if (!visible(entry.data)) context.store.delete(id);
			}

			const store = new Proxy(context.store, {
				get(target, prop) {
					if (prop === 'set') {
						return (entry) => {
							if (visible(entry.data)) return target.set({ ...entry, data: sansDiaposHorsInterne(entry.data, build) });
							// Une page passée en interne pendant le dev disparaît aussitôt.
							target.delete(entry.id);
							return false;
						};
					}
					const value = Reflect.get(target, prop, target);
					return typeof value === 'function' ? value.bind(target) : value;
				},
			});

			return base.load({ ...context, store });
		},
	};
}
