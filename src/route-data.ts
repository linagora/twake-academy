// Middleware de route Starlight.
// 1. Menu (barre latérale et menu mobile) : modules renommés et rangés selon src/data/modules.ts ;
//    « Précédent / Suivant » recalculés dans ce même ordre.
// 2. Table des matières : ajoute « Démos vidéo » aux pages qui affichent <Videos /> (son titre
//    est rendu par le composant, pas par le Markdown, donc Starlight ne le voit pas).
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { getModule, localized, moduleRank } from './data/modules';
import { findPage, pagesById, splitPathname } from './lib/pages';
import { flattenLinks, organizeModules, pagesSeules } from './lib/sidebar';
import { hasVideoSection } from './lib/videos';
import { CLIENT } from './config/site';
import { isHiddenSidebarPath } from './config/sidebar-sections.mjs';

export const onRequest = defineRouteMiddleware(async (context) => {
	const route = context.locals.starlightRoute;
	const locale = route.locale ?? 'fr';
	const path = splitPathname(context.url.pathname).path;
	if (isHiddenSidebarPath(path, CLIENT?.navigation?.lateral_masquer)) route.entry.data.pagefind = false;

	// Le menu sert aussi au menu mobile, présent sur toutes les pages (accueil compris).
	const pages = await pagesById();
	const moduleAt = (href: string) => {
		const module = getModule(findPage(pages, locale, splitPathname(href).path)?.data.module);
		return module ? { name: localized(module.name, locale), rank: moduleRank(module.key) } : undefined;
	};
	// Page hors module rangée après un module (frontmatter `apres`).
	const rankAt = (href: string) => {
		const apres = findPage(pages, locale, splitPathname(href).path)?.data.apres;
		return apres ? moduleRank(apres) + 0.5 : undefined;
	};
	// Libellés d'origine (titres des pages) pour « Précédent / Suivant ».
	const titles = new Map(flattenLinks(route.sidebar).map((link) => [link.href, link.label]));
	route.sidebar = pagesSeules(organizeModules(route.sidebar, moduleAt, context.locals.t('kb.sidebar.overview'), rankAt));
	if (route.hasSidebar) {
		const links = flattenLinks(route.sidebar).map((link) => ({ ...link, label: titles.get(link.href) ?? link.label }));
		const current = links.findIndex((link) => link.isCurrent);
		if (current !== -1) {
			route.pagination = { prev: links[current - 1], next: links[current + 1] };
		}
	}

	if (route.toc && hasVideoSection(route.entry.data) && route.entry.body?.includes('<Videos')) {
		const index = route.toc.items[0]?.slug === '_top' ? 1 : 0;
		route.toc.items.splice(index, 0, {
			depth: 2,
			slug: 'demos-video',
			text: context.locals.t('kb.videos.title'),
			children: [],
		});
	}
});
