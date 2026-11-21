// Remplissage des repères {{…}} d'une diapo du gabarit (Document XML), en place.
import { NS } from './ooxml.mjs';

const CHEMIN = '[a-z0-9_.]+';
const REPERE = new RegExp(`\\{\\{(${CHEMIN})\\}\\}`, 'g');
const SEUL = new RegExp(`^\\{\\{(${CHEMIN})\\}\\}$`);
const SI = new RegExp(`^si:(${CHEMIN})$`);

/** « cartes.2.titre » → champs.cartes[1].titre (indices à partir de 1). */
export function valeur(champs, chemin) {
	return chemin.split('.').reduce((v, cle) => (v == null ? undefined : Array.isArray(v) ? v[Number(cle) - 1] : v[cle]), champs);
}

const vide = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0);
const formes = (doc) => ['sp', 'pic', 'cxnSp', 'graphicFrame'].flatMap((t) => [...doc.getElementsByTagNameNS(NS.p, t)]);
const proprietes = (forme) => forme.getElementsByTagNameNS(NS.p, 'cNvPr')[0];

function definirTexte(el, texte) {
	while (el.firstChild) el.removeChild(el.firstChild);
	el.appendChild(el.ownerDocument.createTextNode(texte));
}

/**
 * Met tout le texte d'un paragraphe dans un seul run, celui qui porte la mise en forme dominante (le plus long :
 * « **Twake Mail** est construit sur… » reste en maigre). Les autres runs et sauts de ligne disparaissent.
 */
export function ecrireParagraphe(p, texte) {
	const enfants = [...p.childNodes].filter((n) => n.namespaceURI === NS.a && ['r', 'br', 'fld'].includes(n.localName));
	const runs = enfants.filter((n) => n.localName === 'r');
	if (!runs.length) throw new Error('Paragraphe sans texte : impossible d’y poser un repère');
	const garde = runs.reduce((a, b) => (b.textContent.length > a.textContent.length ? b : a));
	for (const n of enfants) if (n !== garde) p.removeChild(n);
	definirTexte(garde.getElementsByTagNameNS(NS.a, 't')[0], texte);
}

/**
 * Remplit les repères de la diapo. Renvoie les images à poser : [{ forme, image }].
 * Lève une erreur, préfixée par `source` (page#diapo), pour tout repère ou image sans valeur.
 */
export function remplirReperes(doc, champs, source) {
	// 1. Formes facultatives sans valeur.
	for (const f of formes(doc)) {
		const m = SI.exec(proprietes(f)?.getAttribute('name') ?? '');
		if (m && vide(valeur(champs, m[1])) && f.parentNode) f.parentNode.removeChild(f);
	}
	// 2. Images.
	const images = [];
	for (const pic of [...doc.getElementsByTagNameNS(NS.p, 'pic')]) {
		const nv = proprietes(pic);
		const nom = nv.getAttribute('name');
		const m = SEUL.exec(nom) ?? SI.exec(nom);
		if (!m) continue;
		const image = valeur(champs, m[1]);
		if (!image?.octets) throw new Error(`${source} : image « ${m[1]} » manquante`);
		nv.setAttribute('name', m[1]);
		nv.removeAttribute('descr');
		images.push({ forme: pic, image });
	}
	// 3. Les formes gardées perdent leur préfixe.
	for (const f of formes(doc)) {
		const nv = proprietes(f);
		const m = SI.exec(nv?.getAttribute('name') ?? '');
		if (m) nv.setAttribute('name', m[1]);
	}
	// 4. Textes.
	for (const p of [...doc.getElementsByTagNameNS(NS.a, 'p')]) {
		const ts = [...p.getElementsByTagNameNS(NS.a, 't')];
		const seul = SEUL.exec(ts.map((t) => t.textContent).join('').trim());
		if (seul) {
			const v = valeur(champs, seul[1]);
			if (vide(v) || (typeof v === 'object' && !Array.isArray(v))) throw new Error(`${source} : repère « ${seul[1]} » sans valeur`);
			const lignes = (Array.isArray(v) ? v.map(String) : String(v).split('\n')).map((l) => l.trim()).filter(Boolean);
			for (const ligne of lignes) {
				const copie = p.cloneNode(true);
				ecrireParagraphe(copie, ligne);
				p.parentNode.insertBefore(copie, p);
			}
			p.parentNode.removeChild(p);
			continue;
		}
		for (const t of ts) {
			if (!t.textContent.includes('{{')) continue;
			definirTexte(
				t,
				t.textContent.replace(REPERE, (_, chemin) => {
					const v = valeur(champs, chemin);
					if (vide(v) || typeof v === 'object') throw new Error(`${source} : repère « ${chemin} » sans valeur texte`);
					return String(v);
				})
			);
		}
	}
	return images;
}
