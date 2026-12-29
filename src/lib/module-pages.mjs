// Rattachement des pages aux modules, sans dépendance à Astro (testable avec node --test).
// Une page action vit dans modules/<clé>/ et ne porte pas `module` : ce champ désigne la page du module.
import { DEFAULT_LOCALE, LOCALES } from '../config/locales.mjs';

/** `fr/modules/mail/message-absence` → `{ locale: 'fr', path: 'modules/mail/message-absence' }`. */
export function splitId(id) {
	const [first = '', ...rest] = id.split('/');
	return first in LOCALES ? { locale: first, path: rest.join('/') } : { locale: DEFAULT_LOCALE, path: id };
}

/** Clé du module d'un chemin `modules/<clé>[/…]`. */
export function moduleKeyOfPath(path) {
	return /^modules\/([^/]+)(?:\/|$)/.exec(path)?.[1];
}

/** Module d'une page : son frontmatter, sinon le dossier où elle est rangée. */
export function pageModuleKey(page) {
	return page.data.module ?? moduleKeyOfPath(splitId(page.id).path);
}

/**
 * Pages d'action d'un module dans une langue (repli sur la langue par défaut),
 * hors page du module et pages absentes du menu (`sidebar.hidden`), triées par `sidebar.order` puis par chemin.
 */
export function moduleActionPages(pages, locale, moduleKey) {
	const byPath = new Map();
	for (const page of pages) {
		const { locale: pageLocale, path } = splitId(page.id);
		if (moduleKeyOfPath(path) !== moduleKey || path === `modules/${moduleKey}` || page.data.sidebar?.hidden) continue;
		if (pageLocale === locale || (pageLocale === DEFAULT_LOCALE && !byPath.has(path))) byPath.set(path, page);
	}
	return [...byPath.entries()]
		.sort(([pathA, a], [pathB, b]) => (a.data.sidebar?.order ?? 0) - (b.data.sidebar?.order ?? 0) || pathA.localeCompare(pathB))
		.map(([path, page]) => ({ path, page }));
}
