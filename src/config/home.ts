// Réglages de la page d'accueil. Les textes fixes sont dans src/content/i18n/<langue>.json (kb.home.*).

/** Recherches fréquentes : libellé, requête, module concerné (masquée si sa page n'est pas dans le build). */
export const POPULAR_SEARCHES: Record<string, { label: string; query: string; module?: string }[]> = {
	fr: [
		{ label: 'Déléguer sa boîte mail', query: 'délégation', module: 'mail' },
		{ label: 'Synchroniser l’agenda avec Outlook', query: 'Outlook', module: 'agenda' },
		{ label: 'Compte rendu IA d’une visio', query: 'compte rendu', module: 'visio' },
		{ label: 'Migrer depuis Exchange', query: 'Exchange' },
	],
	en: [
		{ label: 'Delegate a mailbox', query: 'delegate', module: 'mail' },
		{ label: 'Sync your calendar with Outlook', query: 'Outlook', module: 'agenda' },
		{ label: 'AI meeting minutes', query: 'minutes', module: 'visio' },
		{ label: 'Migrate from Exchange', query: 'Exchange' },
	],
};

/**
 * Démos vidéo de l'accueil : une vidéo en avant puis les suivantes.
 * La présentation générale (page des modules) d'abord, puis la première vidéo de chaque module listé ;
 * on complète avec les autres.
 */
export const HOME_VIDEOS = {
	modules: ['visio', 'mail', 'agenda', 'space', 'drive'],
	count: 5,
};

/** Cartes « Par où commencer ? ». Une carte sans page cible s'affiche sans lien. */
export const PATHS: { key: 'users' | 'admins' | 'cio'; path: string; dark?: boolean }[] = [
	{ key: 'users', path: 'modules' },
	{ key: 'admins', path: 'administration' },
	{ key: 'cio', path: 'deployer/methodologie-migration', dark: true },
];
