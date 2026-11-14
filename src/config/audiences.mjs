// Niveaux de visibilité et builds.
//
// Chaque build (valeur de KB_AUDIENCE) voit une liste d'audiences de contenu.
// Ajouter un niveau (ex. « partenaires ») = ajouter une entrée ici, sans réécriture :
//   AUDIENCES: ['public', 'partenaires', 'interne']
//   BUILDS:    { public: ['public'], partenaires: ['public', 'partenaires'], interne: [...AUDIENCES] }
//   BLOCKS:    { Interne: 'interne', Partenaires: 'partenaires' }

/** Audiences possibles dans le frontmatter `audience:` d'une page ou d'une vidéo. */
export const AUDIENCES = /** @type {const} */ (['public', 'interne']);

/** Audience d'une page sans `audience:` dans son frontmatter (sécurité par défaut). */
export const DEFAULT_PAGE_AUDIENCE = 'interne';

/** Audience d'une vidéo sans `audience:` (les vidéos sont publiques pour l'instant). */
export const DEFAULT_VIDEO_AUDIENCE = 'public';

/** Pour chaque build, les audiences de contenu qu'il publie. */
export const BUILDS = {
	public: ['public'],
	interne: [...AUDIENCES],
};

/** Composants MDX de bloc réservés à une audience : <Interne>…</Interne>. */
export const BLOCKS = {
	Interne: 'interne',
};

/** Build par défaut quand KB_AUDIENCE n'est pas défini (développement). */
export const DEFAULT_BUILD = 'interne';

/** Build courant, lu dans KB_AUDIENCE. Échoue sur une valeur inconnue. */
export function currentBuild() {
	const value = process.env.KB_AUDIENCE || DEFAULT_BUILD;
	if (!Object.hasOwn(BUILDS, value)) {
		throw new Error(
			`KB_AUDIENCE="${value}" inconnu. Valeurs possibles : ${Object.keys(BUILDS).join(', ')}.`
		);
	}
	return value;
}

/** Vrai si un contenu d'audience `audience` est publié dans le build `build`. */
export function isVisible(audience, build = currentBuild()) {
	return BUILDS[build].includes(audience);
}
