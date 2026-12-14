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
	hero: { titre?: ClientText; sous_titre?: ClientText; badge?: ClientText; description?: ClientText; recherche?: boolean; recherches_frequentes?: ClientText[] | { actif?: boolean; titre?: ClientText; couleur_texte?: string; couleur_fond?: string; couleur_bordure?: string; couleur_texte_survol?: string; couleur_fond_survol?: string; couleur_bordure_survol?: string; elements: { titre: ClientText; lien: string }[] }; disposition?: 'modules' | 'centre' | 'panneau' | 'illustration'; image?: ClientImage; modules?: string[]; colonnes_modules?: number; couleur_fond?: string; couleur_titre?: string; couleur_texte?: string; couleur_bouton_fond?: string; couleur_bouton_texte?: string; boutons?: { titre: ClientText; lien: string; fleche?: boolean }[]; panneau?: { titre: ClientText; position?: 'gauche' | 'droite'; elements: { titre: ClientText; texte?: ClientText; lien?: string; liens?: { titre: ClientText; lien: string }[] }[] } } | null;
	liens: Record<string, { url?: string; page?: string }>;
	navigation: { masquer?: NavKey[]; lateral_masquer?: string[]; header?: { cle?: NavKey; titre?: ClientText; lien?: string; bouton?: boolean }[]; lateral?: ClientSidebarItem[]; couleur_fond?: string; couleur_liens?: string; couleur_lateral_fond?: string; couleur_lateral_texte?: string } | null;
	page_accueil: { blocs: (ClientHomeBlock | ClientHeroBlock | ClientImageBlock)[] } | null;
	footer: { colonnes?: { titre: ClientText; liens: { titre: ClientText; lien: string }[] }[]; logo?: 'client' | 'linagora' | 'aucun'; nom?: ClientText; description?: ClientText; copyright?: ClientText; couleur_fond?: string; couleur_titres?: string; couleur_texte?: string; couleur_liens?: string; mentions_legales?: string } | null;
	bouton_flottant: { actif: boolean; titre?: ClientText; lien?: string; mode?: 'lien' | 'fenetre'; fenetre?: { titre: ClientText; description?: ClientText; couleur_fond?: string; couleur_texte?: string; couleur_liens?: string; liens: { titre: ClientText; lien: string; label?: ClientText }[] };  position: 'bas-droite' | 'bas-gauche'; mobile: boolean; ordinateur?: boolean; nouvel_onglet?: boolean; icone?: 'info' | 'external' | 'globe' | 'shield' | 'arrow-right'; couleur_fond?: string; couleur_texte?: string; taille?: 'petit' | 'normal' | 'grand'; forme?: 'arrondi' | 'pilule' } | null;
}

type ClientText = { fr: string } & Record<string, string>;
export interface ClientImage { fichier: string; texte_alternatif: ClientText; position?: 'gauche' | 'droite' }
export interface ClientSidebarItem { titre: ClientText; actif: boolean; lien?: string; elements?: ClientSidebarItem[]; icone?: 'info' | 'external' | 'globe' | 'shield' | 'arrow-right' }
export interface ClientImageBlock { id: string; type: 'image'; actif: boolean; image: ClientImage; affichage?: 'conteneur' | 'pleine-largeur' | 'plein-ecran'; largeur?: string; largeur_max?: string; hauteur?: string; hauteur_max?: string; ajustement?: 'contain' | 'cover'; position_image?: 'centre' | 'gauche' | 'droite' | 'haut' | 'bas'; alignement?: 'gauche' | 'centre' | 'droite'; ratio?: string; couleur_fond?: string; espacement_haut?: string; espacement_bas?: string; arrondi?: string; bordure?: 'aucune' | 'fine'; ombre?: 'aucune' | 'discrete' | 'marquee'; lien?: string; legende?: ClientText }
export interface ClientHeroBlock { id: string; type: 'hero'; actif: boolean }
export interface ClientColors { couleur_fond?: string; couleur_titre?: string; couleur_texte?: string; couleur_liens?: string }
export interface ClientHomeBlock extends ClientColors {
	id: string;
	type: 'cartes-editoriales' | 'cartes-icones' | 'cartes-images' | 'texte-image' | 'multimedia' | 'etapes' | 'deux-colonnes' | 'bandeau' | 'grille-modules';
	titre: ClientText;
	surtitre?: ClientText;
	description?: ClientText;
	image?: ClientImage;
	videos?: string[];
	videos_automatiques?: boolean;
	lien_bibliotheque?: string;
	actif: boolean;
	colonnes: number;
	modules_automatiques?: boolean;
	cartes_cliquables?: boolean;
	position_icone?: 'dessus' | 'cote';
	boutons?: { titre: ClientText; lien: string; fleche?: boolean }[];
	couleur_bouton_fond?: string;
	couleur_bouton_texte?: string;
	elements: (ClientColors & { titre: ClientText; description?: ClientText; surtitre?: ClientText; lien?: string; mise_en_avant?: boolean; module?: string; icone?: 'info' | 'external' | 'globe' | 'shield' | 'arrow-right'; libelle_lien?: ClientText; fleche?: boolean; image?: ClientImage })[];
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
		{ key: 'videos', path: 'videos' },
		{ key: 'guides', path: 'guides' },
		{ key: 'admin', path: 'administration' },
		{ key: 'news', path: 'nouveautes', homeOnly: true },
	],
	interne: [
		{ key: 'why', path: 'pourquoi-twake/pour-qui', section: 'pourquoi-twake' },
		{ key: 'features', path: 'modules' },
		{ key: 'mcp', path: 'modules/mcp' },
		{ key: 'videos', path: 'videos' },
		{ key: 'presales', path: 'avant-vente' },
		{ key: 'projects', path: 'projets' },
	],
	client: [
		{ key: 'mySpace', path: 'mon-espace' },
		{ key: 'why', path: 'pourquoi-twake/pour-qui', section: 'pourquoi-twake' },
		{ key: 'features', path: 'modules' },
		{ key: 'mcp', path: 'modules/mcp' },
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
