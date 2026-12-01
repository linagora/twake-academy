import { BUILD_KIND, NAV, SITE_URLS, type NavKey } from '../config/site';
import { getModule, moduleRank, type Module } from '../data/modules';
import { DEFAULT_LOCALE, findPage, pageUrl, splitPathname, type Page } from './pages';

export interface NavLink {
	key: NavKey;
	href: string;
	current: boolean;
	homeOnly: boolean;
	menuOnly: boolean;
}

/** Liens de navigation principale dont la page existe dans ce build. */
export function navLinks(pages: Map<string, Page>, locale: string, pathname: string): NavLink[] {
	const { path: currentPath } = splitPathname(pathname);
	const items = NAV[BUILD_KIND].filter((item) => findPage(pages, locale, item.path));
	const inSection = (section: string) => currentPath === section || currentPath.startsWith(`${section}/`);
	// Rubrique courante : la plus précise (« MCP » plutôt que « Fonctionnalités » sur modules/mcp).
	const current = items
		.map((item) => item.section ?? item.path)
		.filter(inSection)
		.sort((a, b) => b.length - a.length)[0];
	return items.map((item) => ({
		key: item.key,
		href: pageUrl(locale, item.path),
		current: (item.section ?? item.path) === current,
		homeOnly: Boolean(item.homeOnly),
		menuOnly: Boolean(item.menuOnly),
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

/**
 * Déconnexion (build interne) : endpoint standard d'oauth2-proxy, puis retour sur la même
 * langue du site public. En démo, Hermes traduit cette adresse en déconnexion Authelia.
 */
export function signOutUrl(locale: string): string {
	// Le site public n'a pas de préfixe : `/<langue>/`, même depuis un espace client.
	const back = new URL(`/${locale}/`, SITE_URLS.public).href;
	return `/oauth2/sign_out?rd=${encodeURIComponent(back)}`;
}

/** Page de choix des espaces, sur le domaine interne (servie par nginx, collaborateurs seulement). */
export function spacesPath(locale: string): string {
	return locale === 'en' ? '/_espaces/en/' : '/_espaces/';
}

/** « Se connecter » depuis le site public : la page de choix, après la connexion par oauth2-proxy. */
export function spacesUrl(locale: string): string {
	return new URL(spacesPath(locale), SITE_URLS.interne).href;
}
