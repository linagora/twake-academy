import { BUILD, NAV, SITE_URLS, type NavKey } from '../config/site';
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

/** Pages de module (frontmatter `module`), dans la langue demandée avec repli. */
export function modulePages(pages: Map<string, Page>, locale: string): { href: string; label: string }[] {
	const seen = new Map<string, { href: string; label: string; order: number }>();
	for (const page of pages.values()) {
		if (!page.data.module) continue;
		const { locale: pageLocale, path } = splitPathname(`/${page.id}/`);
		if (pageLocale !== locale && pageLocale !== DEFAULT_LOCALE) continue;
		if (seen.has(path) && pageLocale !== locale) continue;
		seen.set(path, {
			href: pageUrl(locale, path),
			label: (page.data.sidebar.label ?? page.data.title).replace(/^Twake\s+/, ''),
			order: page.data.sidebar.order ?? Number.MAX_SAFE_INTEGER,
		});
	}
	return [...seen.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

/** URL de la même page sur l'autre version du site (publique ↔ interne). */
export function otherVersionUrl(pathname: string, target: 'public' | 'interne'): string {
	return new URL(pathname, SITE_URLS[target]).href;
}
