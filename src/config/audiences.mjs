// Niveaux de visibilité et builds.
//
// Chaque build (valeur de KB_AUDIENCE, ou `client:<id>` pour KB_CLIENT) voit une liste d'audiences de contenu.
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

/** Pour chaque build, les audiences de contenu qu'il publie (les builds client sont calculés, voir audiencesOf). */
export const BUILDS = {
	public: ['public'],
	interne: [...AUDIENCES],
};

/**
 * Composants MDX de bloc réservés : <Interne>…</Interne> (audience fixe) et
 * <Client id="docaposte">…</Client> (audience du client nommé).
 */
export const BLOCKS = {
	Interne: 'interne',
	Client: (/** @type {string} */ id) => `client:${id}`,
};

/** Audience d'un bloc réservé, d'après son nom et son attribut `id`. */
export function blockAudience(name, id) {
	const audience = BLOCKS[name];
	return typeof audience === 'function' ? audience(id) : audience;
}

/** Identifiant du client d'un build `client:<id>`, sinon `undefined`. */
export function clientIdOf(build) {
	return build.startsWith('client:') ? build.slice('client:'.length) : undefined;
}

/** Nature du build : `public`, `interne` ou `client`. */
export function buildKind(build) {
	return build.startsWith('client:') ? 'client' : build;
}

/** Audiences publiées par un build ; un espace client publie le public et son propre contenu. */
export function audiencesOf(build) {
	if (Object.hasOwn(BUILDS, build)) return BUILDS[build];
	if (clientIdOf(build)) return ['public', build];
	throw new Error(`Build inconnu : ${build}`);
}

/** Build par défaut quand KB_AUDIENCE n'est pas défini (développement). */
export const DEFAULT_BUILD = 'interne';

/** Build courant : `client:<id>` si KB_CLIENT est défini, sinon KB_AUDIENCE. Échoue sur une valeur inconnue. */
export function currentBuild() {
	const client = process.env.KB_CLIENT;
	if (client) {
		if (process.env.KB_AUDIENCE) {
			throw new Error('KB_CLIENT et KB_AUDIENCE ne se combinent pas : un espace client est un build à part.');
		}
		if (!/^[a-z0-9][a-z0-9-]*$/.test(client)) {
			throw new Error(`KB_CLIENT="${client}" invalide (minuscules, chiffres et tirets).`);
		}
		return `client:${client}`;
	}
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
	return audiencesOf(build).includes(audience);
}
