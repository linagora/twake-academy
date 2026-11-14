import { BUILD, NAV, SITE_URLS, type NavKey } from '../config/site';
import { getModule, moduleRank, type Module } from '../data/modules';
import { DEFAULT_LOCALE, findPage, pageUrl, splitPathname, type Page } from './pages';

export interface NavLink {
	key: NavKey;
	href: string;
	current: boolean;
	homeOnly: boolean;
}

/** Liens de navigation principale dont la page existe dans ce build. */
export function navLinks(pages: Map<string, Page>, locale: string, pathname: string): NavLink[] {
	const { path: currentPath } = splitPathname(pathname);
	return NAV[BUILD].filter((item) => findPage(pages, locale, item.path)).map((item) => ({
		key: item.key,
		href: pageUrl(locale, item.path),
		current: currentPath === item.path || currentPath.startsWith(`${item.path}/`),
		homeOnly: Boolean(item.homeOnly),
	}));
}

/** Pages de module (frontmatter `module`) du build, dans l'ordre de src/data/modules.ts. */
export function moduleEntries(
	pages: Map<string, Page>,
	locale: string
): { module: Module; href: string; title: string; description?: string }[] {
	const byPath = new Map<string, Page>();
	for (const page of pages.values()) {
		if (!getModule(page.data.module)) continue;
		const { locale: pageLocale, path } = splitPathname(`/${page.id}/`);
		if (pageLocale === locale || (pageLocale === DEFAULT_LOCALE && !byPath.has(path))) byPath.set(path, page);
	}
	return [...byPath.entries()]
		.map(([path, page]) => ({
			module: getModule(page.data.module)!,
			href: pageUrl(locale, path),
			title: page.data.title,
			description: page.data.description,
		}))
		.sort((a, b) => moduleRank(a.module.key) - moduleRank(b.module.key));
}

/** URL de la même page sur l'autre version du site (publique ↔ interne). */
export function otherVersionUrl(pathname: string, target: 'public' | 'interne'): string {
	return new URL(pathname, SITE_URLS[target]).href;
}
