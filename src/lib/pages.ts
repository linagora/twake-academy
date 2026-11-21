// Accès aux pages du build courant (les pages filtrées par audience n'existent pas ici).
import { getCollection, type CollectionEntry } from 'astro:content';
import { DEFAULT_LOCALE, LOCALES as LOCALE_CONFIG } from '../config/locales.mjs';
import { urlHelpers } from './urls.mjs';

export type Page = CollectionEntry<'docs'>;

export { DEFAULT_LOCALE };
export const LOCALES = Object.keys(LOCALE_CONFIG);
/** Langues avec leur libellé et leur code BCP 47. */
export const LOCALE_ENTRIES = Object.entries(LOCALE_CONFIG) as [string, { label: string; lang: string }][];

const urls = urlHelpers(import.meta.env.BASE_URL, LOCALES, DEFAULT_LOCALE);

/** URL d'une page : `<préfixe>/<langue>/<chemin>/` (préfixe : option `base`, `/docaposte` pour un espace client). */
export function pageUrl(locale: string, path = ''): string {
	return urls.pageUrl(locale, path);
}

/** Sépare `<préfixe>/<langue>/<chemin>/` en langue et chemin. */
export function splitPathname(pathname: string): { locale: string; path: string } {
	return urls.splitPathname(pathname);
}

/** La même page dans une autre langue. */
export function localizedPathname(pathname: string, locale: string): string {
	return pageUrl(locale, splitPathname(pathname).path);
}

/** Cible du sélecteur de langue : la page équivalente, ou l'accueil depuis la page 404. */
export function languageSwitchHref(entryId: string, pathname: string, locale: string): string {
	return entryId === '404' || entryId.endsWith('/404') ? pageUrl(locale) : localizedPathname(pathname, locale);
}

/** Index des pages par identifiant (`fr/modules/mail`). */
export async function pagesById(): Promise<Map<string, Page>> {
	// Comme Starlight : les brouillons (`draft: true`) n'existent pas dans les builds de production.
	const entries = await getCollection('docs', ({ data }) => import.meta.env.MODE !== 'production' || !data.draft);
	return new Map(entries.map((entry) => [entry.id, entry]));
}

/**
 * Page affichée à `/<locale>/<path>/` : sa traduction, sinon la page de la langue
 * par défaut (repli Starlight). `undefined` si elle n'existe pas dans ce build.
 */
export function findPage(pages: Map<string, Page>, locale: string, path: string): Page | undefined {
	const id = (l: string) => (path ? `${l}/${path}` : l);
	return pages.get(id(locale)) ?? pages.get(id(DEFAULT_LOCALE));
}

/** Vrai si la table des matières a au moins un titre (l'entrée « _top » seule ne compte pas). */
export function hasTocItems(toc: { items: { slug: string }[] } | undefined): boolean {
	return Boolean(toc?.items.some((item) => item.slug !== '_top'));
}
