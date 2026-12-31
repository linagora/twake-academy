// Réglages du site : navigation, liens externes, URL des deux versions.
// Les libellés sont traduits dans src/content/i18n/<langue>.json (clés kb.*).
import { buildKind } from './audiences.mjs';

type Strings = keyof typeof import('../content/i18n/fr.json');
/** Suffixes des clés de traduction commençant par `P` (ex. « features » pour kb.nav.features). */
type KeysUnder<P extends string> = { [K in Strings]: K extends `${P}${infer S}` ? S : never }[Strings];
export type NavKey = Exclude<KeysUnder<'kb.nav.'>, 'label'>;
export type FooterKey = KeysUnder<'kb.footer.'>;

/** Build courant : `public`, `interne` ou `client:<id>` (KB_AUDIENCE, KB_CLIENT), fixé par astro.config.mjs. */
export type Build = string;
export type BuildKind = 'public' | 'interne' | 'client';

export const BUILD: Build = __KB_BUILD__;
export const BUILD_KIND = buildKind(BUILD) as BuildKind;

/** Configuration publiable du client de l'espace courant (clients/<id>/client.yml, sans le groupe). */
export interface ClientConfig {
	id: string;
	nom: { fr: string } & Record<string, string>;
	modules: string[];
	instance: Record<string, string>;
	accueil: ({ fr: string } & Record<string, string>) | null;
	brandLogo?: string;
	cartes_modules?: Record<string, { description?: { fr: string; en?: string }; ressources?: { page: string }[] }>;
}

/** Client de l'espace courant, `null` dans les builds public et interne. */
export const CLIENT: ClientConfig | null = __KB_CLIENT__;

/** URL de base des deux versions (PUBLIC_SITE_URL, INTERNAL_SITE_URL). */
export const SITE_URLS: Record<'public' | 'interne', string> = __KB_SITE_URLS__;

/** Domaine des adresses des collaborateurs (STAFF_EMAIL_DOMAIN), reconnu aussi par nginx. */
export const STAFF_EMAIL_DOMAIN: string = __KB_STAFF_EMAIL_DOMAIN__;

/**
 * Liens externes. Une valeur `undefined` masque le lien partout.
 * [À COMPLÉTER] : demande de démo, code source, dépôt GitLab, contact de l'équipe Twake.
 */
export const LINKS: Record<'twake' | 'youtube' | 'demo' | 'source' | 'contribute' | 'issues' | 'contact', string | undefined> = {
	twake: 'https://twake.ai',
	/** Chaîne YouTube « Twake AI » : toutes les vidéos (simple lien, aucune requête vers Google avant le clic). */
	youtube: 'https://www.youtube.com/@twakeai',
	demo: undefined,
	source: undefined,
	contribute: undefined,
	issues: undefined,
	contact: undefined,
};

export interface NavItem {
	/** Clé de traduction : kb.nav.<key>. */
	key: NavKey;
	/** Chemin de la page cible, sans la langue (ex. « modules »). */
	path: string;
	/** Rubrique signalée comme courante, quand la cible n'en est que la première page (ex. « pourquoi-twake »). */
	section?: string;
	/** Masqué dans l'en-tête des pages (celui qui contient la recherche), faute de place. */
	homeOnly?: boolean;
	/** Masqué dans l'en-tête, même sur l'accueil : menu ☰ seulement, faute de place. */
	menuOnly?: boolean;
}

/**
 * Navigation principale, par build. Un lien n'apparaît que si sa page cible
 * existe dans le build courant : une section interne disparaît donc d'elle-même
 * du site public.
 */
export const NAV: Record<BuildKind, NavItem[]> = {
	public: [
		{ key: 'why', path: 'pourquoi-twake/pour-qui', section: 'pourquoi-twake' },
		{ key: 'features', path: 'modules' },
		{ key: 'mcp', path: 'modules/mcp' },
		{ key: 'teams', path: 'modules/bridge-microsoft-teams', menuOnly: true },
		{ key: 'videos', path: 'videos' },
		{ key: 'guides', path: 'guides' },
		{ key: 'admin', path: 'administration' },
		{ key: 'news', path: 'nouveautes', homeOnly: true },
	],
	interne: [
		{ key: 'why', path: 'pourquoi-twake/pour-qui', section: 'pourquoi-twake' },
		{ key: 'features', path: 'modules' },
		{ key: 'mcp', path: 'modules/mcp' },
		{ key: 'teams', path: 'modules/bridge-microsoft-teams', menuOnly: true },
		{ key: 'videos', path: 'videos' },
		{ key: 'presales', path: 'avant-vente' },
		{ key: 'projects', path: 'projets' },
	],
	client: [
		{ key: 'mySpace', path: 'mon-espace' },
		{ key: 'why', path: 'pourquoi-twake/pour-qui', section: 'pourquoi-twake' },
		{ key: 'features', path: 'modules' },
		{ key: 'mcp', path: 'modules/mcp' },
		{ key: 'teams', path: 'modules/bridge-microsoft-teams', menuOnly: true },
		{ key: 'videos', path: 'videos' },
		{ key: 'guides', path: 'guides' },
		{ key: 'admin', path: 'administration', menuOnly: true },
	],
};

/** Colonnes du pied de page LINAGORA. Les liens sans cible sont masqués. */
export const FOOTER: { key: FooterKey; links: ({ key: FooterKey } & ({ path: string } | { href?: string }))[] }[] = [
	{
		key: 'kb',
		links: [
			{ key: 'features', path: 'modules' },
			{ key: 'videos', path: 'videos' },
			{ key: 'news', path: 'nouveautes' },
			{ key: 'faq', path: 'faq' },
		],
	},
	{
		key: 'twake',
		links: [
			{ key: 'twakeSite', href: LINKS.twake },
			{ key: 'demo', href: LINKS.demo },
			{ key: 'source', href: LINKS.source },
		],
	},
	{
		key: 'contribute',
		links: [
			{ key: 'propose', href: LINKS.contribute },
			{ key: 'report', href: LINKS.issues },
		],
	},
];
