// Réglages de la page d'accueil. Les textes fixes sont dans src/content/i18n/<langue>.json (kb.home.*).

/** Recherches fréquentes sous le champ de recherche : libellé affiché, requête lancée. */
export const POPULAR_SEARCHES: Record<string, { label: string; query: string }[]> = {
	fr: [
		{ label: 'Déléguer sa boîte mail', query: 'délégation' },
		{ label: 'Synchroniser l’agenda avec Outlook', query: 'Outlook' },
		{ label: 'Compte rendu IA d’une visio', query: 'compte rendu' },
		{ label: 'Migrer depuis Exchange', query: 'Exchange' },
	],
	en: [
		{ label: 'Delegate a mailbox', query: 'delegate' },
		{ label: 'Sync your calendar with Outlook', query: 'Outlook' },
		{ label: 'AI meeting minutes', query: 'minutes' },
		{ label: 'Migrate from Exchange', query: 'Exchange' },
	],
};

/**
 * Démos vidéo de l'accueil : une vidéo en avant puis les suivantes.
 * On prend la première vidéo de chaque module listé, puis on complète avec les autres.
 */
export const HOME_VIDEOS = {
	modules: ['visio', 'mail', 'agenda', 'space', 'drive'],
	count: 5,
};

/** Cartes « Par où commencer ? ». Une carte sans page cible s'affiche sans lien. */
export const PATHS: { key: 'users' | 'admins' | 'cio'; path: string; dark?: boolean }[] = [
	{ key: 'users', path: 'guides' },
	{ key: 'admins', path: 'administration' },
	{ key: 'cio', path: 'guides/migration', dark: true },
];
