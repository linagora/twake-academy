// Traitement du texte commun à l'index et aux questions : mots pour BM25, langue d'une question.

/** Mots vides français et anglais (sans accents, en minuscules), ignorés par BM25. */
const MOTS_VIDES_FR = new Set(
	`a au aux avec ce ces cet cette comme dans de des du elle elles en est et etre il ils je la le les leur leurs lui ma mais me mes mon ne nos notre nous on ou par pas plus pour qu que quel quelle quelles quels qui sa se ses si son sont sur ta te tes ton tu un une vos votre vous y d l n s c j m t qu est-ce faut peut peux puis-je comment quoi ou`.split(/\s+/)
);
const MOTS_VIDES_EN = new Set(
	`a an and are as at be by can could do does for from has have how i if in into is it its me my no not of on or our so than that the their them then there these they this to us was we what when where which who why will with you your yours`.split(/\s+/)
);
const MOTS_VIDES = new Set([...MOTS_VIDES_FR, ...MOTS_VIDES_EN]);

/** Minuscules, sans accents. */
export function plier(texte) {
	return texte.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Racine légère, identique pour le français et l'anglais : pluriels et quelques terminaisons
 * (partager, partagez, partagé, partage → partag). Le sens fin est l'affaire du modèle d'embeddings.
 */
export function racine(mot) {
	if (mot.length <= 3 || /\d/.test(mot)) return mot;
	let m = mot;
	if (m.endsWith('ies') && m.length > 5) m = `${m.slice(0, -3)}y`;
	else if (m.endsWith('s') && !m.endsWith('ss')) m = m.slice(0, -1);
	else if (/eaux$/.test(m)) m = m.slice(0, -1);
	for (const fin of ['ement', 'ing', 'ee', 'er', 'ez', 'ed', 'e']) {
		if (m.endsWith(fin) && m.length - fin.length >= 4) return m.slice(0, -fin.length);
	}
	return m;
}

/**
 * Mots d'un texte pour BM25. Les mots collés par la mise en page (« e-mailÉcrire », titre de carte
 * suivi de sa description) donnent aussi leurs parties : « frugalitéJMAP » → frugalitejmap, frugalite, jmap.
 */
export function mots(texte) {
	const resultat = [];
	for (const brut of texte.match(/[\p{L}\p{N}]+/gu) ?? []) {
		const parties = brut.split(/(?<=\p{Ll})(?=\p{Lu})/u);
		const formes = parties.length > 1 ? [brut, ...parties] : [brut];
		for (const forme of formes) {
			const mot = plier(forme);
			if (mot.length < 2 || MOTS_VIDES.has(mot)) continue;
			resultat.push(racine(mot));
		}
	}
	return resultat;
}

/** Langue probable d'une question : 'fr', 'en', ou null si rien ne permet de trancher. */
export function devinerLangue(question) {
	const brut = question.toLowerCase().match(/[\p{L}']+/gu) ?? [];
	let fr = /[àâçéèêëîïôûùüÿœ]/.test(question.toLowerCase()) ? 2 : 0;
	let en = 0;
	for (const mot of brut) {
		const m = plier(mot);
		if (MOTS_VIDES_FR.has(m) && !MOTS_VIDES_EN.has(m)) fr++;
		if (MOTS_VIDES_EN.has(m) && !MOTS_VIDES_FR.has(m)) en++;
	}
	if (fr > en) return 'fr';
	if (en > fr) return 'en';
	return null;
}
