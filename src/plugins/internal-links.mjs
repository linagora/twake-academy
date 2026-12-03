import { DEFAULT_LOCALE, LOCALES } from '../config/locales.mjs';

/**
 * Plugin Sätteri (mdast) pour les liens Markdown écrits à la main vers une autre page
 * (`[Drive](/fr/modules/drive/)`).
 *
 * Espace client : le lien reçoit le préfixe `/<id>` ; s'il vise une page absente du build
 * (module non souscrit, page interne), il devient du texte simple.
 * Builds public et interne (branche de gestion de crise, modules retirés) : seul le repli en texte s'applique.
 *
 * @param {{ base?: string, published?: Set<string> }} options
 */
export function internalLinksPlugin({ base = '', published } = {}) {
	if (!base && !published) return () => undefined;
	return () => ({
		name: 'twake-internal-links',
		link(node, ctx) {
			const target = localTarget(node.url);
			if (!target) return;
			if (published && !isPublished(target, published)) {
				ctx.replaceNode(node, { type: 'text', value: ctx.textContent(node) });
			} else {
				if (base) ctx.setProperty(node, 'url', `${base}${node.url}`);
			}
		},
	});
}

/** `/fr/modules/drive/#x` → `{ locale: 'fr', path: 'modules/drive' }` ; autre adresse → `undefined`. */
export function localTarget(url) {
	const match = /^\/([a-z]{2})(\/[^?#]*)?(?:[?#].*)?$/.exec(url);
	if (!match || !(match[1] in LOCALES)) return undefined;
	return { locale: match[1], path: (match[2] ?? '').split('/').filter(Boolean).join('/') };
}

/** Vrai si la page existe dans le build, dans sa langue ou en repli dans la langue par défaut. */
export function isPublished({ locale, path }, published) {
	const id = (code) => (path ? `${code}/${path}` : code);
	return published.has(id(locale)) || published.has(id(DEFAULT_LOCALE));
}
