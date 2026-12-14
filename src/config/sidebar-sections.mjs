/** Identifiants et chemins des rubriques du menu documentaire commun. */
export const SIDEBAR_SECTIONS = [
	{ key: 'pourquoi', fr: 'Pourquoi Twake.ai', en: 'Why Twake.ai', paths: ['pourquoi-twake'] },
	{ key: 'modules', fr: 'Modules', en: 'Modules', paths: ['modules'] },
	{ key: 'guides', fr: 'Guides', en: 'Guides', paths: ['guides'] },
	{ key: 'administration', fr: 'Administration', en: 'Administration', paths: ['administration'] },
	{ key: 'technologies', fr: 'Technologies', en: 'Technologies', paths: ['technologie'] },
	{ key: 'securite', fr: 'Sécurité', en: 'Security', paths: ['securite'] },
	{ key: 'ecosysteme', fr: 'Écosystème', en: 'Ecosystem', paths: ['ecosysteme'] },
	{ key: 'deployer', fr: 'Déployer Twake.ai', en: 'Deploy Twake.ai', paths: ['deployer'] },
	{ key: 'faq', fr: 'Questions fréquentes', en: 'Frequently asked questions', paths: ['faq'] },
	{ key: 'interne', fr: 'Interne', en: 'Internal', paths: ['avant-vente', 'projets', 'contribuer'] },
];

/** Une rubrique masquée est également exclue de l’index de recherche du client. */
export function isHiddenSidebarPath(path, hidden = []) {
	return SIDEBAR_SECTIONS.some(
		(section) =>
			hidden.includes(section.key) && section.paths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)),
	);
}
