// Adresses des pages, avec le préfixe du build (option `base` d'Astro : « / », ou « /docaposte »
// pour un espace client). Sans dépendance à Astro : testable avec node --test.

/**
 * `/docaposte/` → `/docaposte` ; `/` ou vide → ``.
 * @param {string} [base]
 * @returns {string}
 */
export function normalizeBase(base = '/') {
	return base.replace(/\/+$/, '');
}

/**
 * Fonctions d'adresse pour un préfixe et des langues donnés.
 * @param {string} base
 * @param {string[]} locales
 * @param {string} defaultLocale
 */
export function urlHelpers(base, locales, defaultLocale) {
	const prefix = normalizeBase(base);

	/**
	 * URL d'une page : `<préfixe>/<langue>/<chemin>/`.
	 * @param {string} locale
	 * @param {string} [path]
	 * @returns {string}
	 */
	const pageUrl = (locale, path = '') => `${prefix}${path ? `/${locale}/${path}/` : `/${locale}/`}`;

	/**
	 * Sépare `<préfixe>/<langue>/<chemin>/` en langue et chemin ; le préfixe est retiré s'il est présent.
	 * @param {string} pathname
	 * @returns {{ locale: string, path: string }}
	 */
	const splitPathname = (pathname) => {
		const local =
			prefix && (pathname === prefix || pathname.startsWith(`${prefix}/`)) ? pathname.slice(prefix.length) : pathname;
		const [first = '', ...rest] = local.split('/').filter(Boolean);
		if (locales.includes(first)) return { locale: first, path: rest.join('/') };
		return { locale: defaultLocale, path: [first, ...rest].filter(Boolean).join('/') };
	};

	return { pageUrl, splitPathname };
}
