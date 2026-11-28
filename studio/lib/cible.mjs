// Cibles des gestes, communes au tournage (scenarios/) et aux aperçus (apercus/) : un sélecteur se recopie de l'un à
// l'autre. Une cible est l'une de :
//   { role, name?, exact? }  rôle et nom accessibles (exact : true par défaut ; sans nom, tout élément de ce rôle)
//   { texte, exact? }        texte affiché
//   { css }                  sélecteur CSS (Playwright : :has-text(), :visible… acceptés)
//   { rect: [x, y, l, h] }   rectangle de l'écran (tournage seulement : rien à cliquer ni à lire)
// et, sauf pour rect :
//   dans: <cible>            conteneur qui délimite la recherche (role, texte ou css), par exemple une fenêtre
//   index: n                 le n-ième élément visible (0 le premier, -1 le dernier) quand plusieurs correspondent

/** Langues des prises : chaque texte d'un scénario ou d'un aperçu est unique, ou donné dans chacune ({ fr, en }). */
export const LANGUES = ['fr', 'en'];

const SORTES = ['role', 'texte', 'css', 'rect'];

/** Texte unique ou un par langue ({ fr, en }) ; ajoute ses erreurs à `erreurs`. */
export function texte(value, chemin, erreurs) {
	// En YAML, { fr: Relisez, puis envoyez, en: … } donne une clé « puis envoyez » : texte coupé à la virgule.
	if (typeof value === 'string' && value.trim()) return;
	if (value && typeof value === 'object' && !Array.isArray(value)) {
		const enTrop = Object.keys(value).filter((k) => !LANGUES.includes(k));
		if (enTrop.length) erreurs.push(`${chemin} : clé inattendue « ${enTrop.join(', ')} » (virgule dans un texte ? le mettre entre guillemets)`);
		for (const l of LANGUES) if (typeof value[l] !== 'string' || !value[l].trim()) erreurs.push(`${chemin}.${l} : texte manquant`);
		return;
	}
	erreurs.push(`${chemin} : texte manquant`);
}

export function rect(value, chemin, erreurs) {
	if (!Array.isArray(value) || value.length !== 4 || !value.every(Number.isFinite)) erreurs.push(`${chemin} : [x, y, largeur, hauteur] attendu`);
}

/**
 * Vérifie une cible et ajoute ses erreurs à `erreurs`. rect : false refuse le rectangle (aperçus, conteneur « dans »,
 * témoin de langue : il faut un élément de la page).
 */
export function validerCible(value, chemin, erreurs, { rect: rectPermis = true } = {}) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return erreurs.push(`${chemin} : cible manquante`);
	const sortes = SORTES.filter((s) => s in value);
	const attendu = rectPermis ? '{ role, name }, { texte }, { css } ou { rect }' : '{ role, name }, { texte } ou { css }';
	if (sortes.length !== 1) return erreurs.push(`${chemin} : ${attendu} attendu${sortes.length > 1 ? ` (une seule sorte, pas ${sortes.join(' et ')})` : ''}`);
	const [sorte] = sortes;
	if (sorte === 'rect') {
		if (!rectPermis) return erreurs.push(`${chemin} : ${attendu} attendu (pas de rectangle ici)`);
		if ('dans' in value || 'index' in value) erreurs.push(`${chemin} : un rectangle ne prend ni dans ni index`);
		return rect(value.rect, `${chemin}.rect`, erreurs);
	}
	if (sorte === 'role') {
		if (typeof value.role !== 'string' || !value.role) erreurs.push(`${chemin}.role : rôle attendu (button, link…)`);
		// Sans nom : tout élément de ce rôle (une fenêtre { role: dialog }, un menu ouvert).
		if (value.name !== undefined) texte(value.name, `${chemin}.name`, erreurs);
	} else texte(value[sorte], `${chemin}.${sorte}`, erreurs);
	if (value.exact !== undefined && typeof value.exact !== 'boolean') erreurs.push(`${chemin}.exact : true ou false attendu`);
	if (value.index !== undefined && !Number.isInteger(value.index)) erreurs.push(`${chemin}.index : entier attendu (0 le premier, -1 le dernier)`);
	if (value.dans !== undefined) validerCible(value.dans, `${chemin}.dans`, erreurs, { rect: false });
}

/**
 * Localisateur Playwright de la cible dans `racine` (page ou cadre), délimité par « dans ». Sans tenir compte de
 * l'index ni de la visibilité : c'est à l'appelant de choisir parmi les éléments trouvés (voir choisir).
 */
export function localiserCible(racine, cible) {
	const base = cible.dans ? localiserCible(racine, cible.dans) : racine;
	const exact = cible.exact ?? true;
	if (cible.css !== undefined) return base.locator(cible.css);
	if (cible.role !== undefined) return base.getByRole(cible.role, { name: cible.name, exact });
	return base.getByText(cible.texte, { exact });
}

/** L'élément désigné parmi les éléments visibles trouvés : celui de l'index, ou le seul. null s'il n'y en a pas (encore). */
export function choisir(visibles, cible) {
	if (cible.index === undefined) return visibles.length === 1 ? visibles[0] : null;
	return visibles.at(cible.index) ?? null;
}

/** Description lisible d'une cible, pour les messages d'erreur et les journaux. */
export function decrire(cible) {
	if (!cible) return 'cible manquante';
	let d;
	if (cible.rect) d = `rectangle [${cible.rect.join(', ')}]`;
	else if (cible.css !== undefined) d = `css « ${cible.css} »`;
	else if (cible.role !== undefined) d = cible.name === undefined ? `${cible.role}` : `${cible.role} « ${cible.name} »`;
	else d = `texte « ${cible.texte} »`;
	if (cible.index !== undefined) d += ` (index ${cible.index})`;
	if (cible.dans) d += ` dans ${decrire(cible.dans)}`;
	return d;
}
