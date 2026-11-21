// Paquet .pptx (OOXML) : parties XML, relations, types de contenu, nettoyage, propriétés.
// Pur : ni DOM du navigateur ni API Node (JSZip et @xmldom/xmldom tournent dans les deux).
import JSZip from 'jszip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

export const NS = {
	p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
	a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
	r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
	rel: 'http://schemas.openxmlformats.org/package/2006/relationships',
	ct: 'http://schemas.openxmlformats.org/package/2006/content-types',
};

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
export const TYPES_REL = {
	officeDocument: `${REL}officeDocument`,
	slide: `${REL}slide`,
	slideLayout: `${REL}slideLayout`,
	notesSlide: `${REL}notesSlide`,
	notesMaster: `${REL}notesMaster`,
	image: `${REL}image`,
};

export const TYPES_CONTENU = {
	slide: 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml',
	notesSlide: 'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml',
};

export const ouvrir = (octets) => JSZip.loadAsync(octets);
export const enregistrer = (zip) => zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });

export async function lireXml(zip, chemin) {
	const fichier = zip.file(chemin);
	if (!fichier) throw new Error(`Partie absente du paquet : ${chemin}`);
	return new DOMParser().parseFromString(await fichier.async('string'), 'text/xml');
}

export const serialiser = (doc) => new XMLSerializer().serializeToString(doc);
export const ecrireXml = (zip, chemin, doc) => zip.file(chemin, serialiser(doc));

export function echapperXml(texte) {
	return String(texte).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** ppt/slides/slide1.xml → ppt/slides/_rels/slide1.xml.rels ; la racine ('') → _rels/.rels. */
export function cheminRels(partie) {
	if (partie === '') return '_rels/.rels';
	const i = partie.lastIndexOf('/');
	return `${partie.slice(0, i)}/_rels/${partie.slice(i + 1)}.rels`;
}

/** Inverse de cheminRels. */
export function partieDeRels(chemin) {
	if (chemin === '_rels/.rels') return '';
	const m = /^(.*)_rels\/(.+)\.rels$/.exec(chemin);
	if (!m) throw new Error(`Chemin de relations inattendu : ${chemin}`);
	return `${m[1]}${m[2]}`;
}

/** Cible d'une relation (relative à la partie, ou absolue avec « / ») → chemin dans le paquet. */
export function resoudreCible(partie, cible) {
	if (cible.startsWith('/')) return cible.slice(1);
	const segments = partie.split('/').slice(0, -1);
	for (const s of cible.split('/')) {
		if (s === '..') segments.pop();
		else if (s !== '.' && s !== '') segments.push(s);
	}
	return segments.join('/');
}

/** Chemin de `vers` relatif à la partie `depuis` (inverse de resoudreCible). */
export function cibleRelative(depuis, vers) {
	const a = depuis.split('/').slice(0, -1);
	const b = vers.split('/');
	let i = 0;
	while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
	return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}

export async function lireRels(zip, partie) {
	const chemin = cheminRels(partie);
	if (!zip.file(chemin)) return [];
	const doc = await lireXml(zip, chemin);
	return [...doc.getElementsByTagNameNS(NS.rel, 'Relationship')].map((r) => {
		const externe = r.getAttribute('TargetMode') === 'External';
		const cible = r.getAttribute('Target');
		return { id: r.getAttribute('Id'), type: r.getAttribute('Type'), cible: externe ? cible : resoudreCible(partie, cible), externe };
	});
}

export function ecrireRels(zip, partie, rels) {
	const lignes = rels.map(
		(r) =>
			`<Relationship Id="${r.id}" Type="${r.type}" Target="${echapperXml(r.externe ? r.cible : cibleRelative(partie, r.cible))}"${r.externe ? ' TargetMode="External"' : ''}/>`
	);
	zip.file(cheminRels(partie), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${NS.rel}">${lignes.join('')}</Relationships>`);
}

export function prochainId(rels) {
	const pris = new Set(rels.map((r) => r.id));
	let n = 1;
	while (pris.has(`rId${n}`)) n++;
	return `rId${n}`;
}

/** Déclare une partie (Override) ou une extension (Default) dans [Content_Types].xml. */
export async function declarerType(zip, { partie, extension, type }) {
	const doc = await lireXml(zip, '[Content_Types].xml');
	const racine = doc.documentElement;
	if (partie) {
		for (const o of [...racine.getElementsByTagNameNS(NS.ct, 'Override')]) {
			if (o.getAttribute('PartName') === `/${partie}`) racine.removeChild(o);
		}
		const o = doc.createElementNS(NS.ct, 'Override');
		o.setAttribute('PartName', `/${partie}`);
		o.setAttribute('ContentType', type);
		racine.appendChild(o);
	} else {
		const deja = [...racine.getElementsByTagNameNS(NS.ct, 'Default')].some((d) => d.getAttribute('Extension').toLowerCase() === extension);
		if (deja) return;
		const d = doc.createElementNS(NS.ct, 'Default');
		d.setAttribute('Extension', extension);
		d.setAttribute('ContentType', type);
		racine.insertBefore(d, racine.firstChild);
	}
	ecrireXml(zip, '[Content_Types].xml', doc);
}

/** Retire les parties qu'aucune relation n'atteint plus depuis la racine (diapos retirées, médias orphelins). */
export async function nettoyer(zip) {
	const atteintes = new Set(['[Content_Types].xml']);
	const aVisiter = [''];
	while (aVisiter.length) {
		const partie = aVisiter.pop();
		if (!zip.file(cheminRels(partie))) continue;
		atteintes.add(cheminRels(partie));
		for (const r of await lireRels(zip, partie)) {
			if (r.externe || atteintes.has(r.cible)) continue;
			atteintes.add(r.cible);
			aVisiter.push(r.cible);
		}
	}
	const retirees = Object.keys(zip.files).filter((c) => !zip.files[c].dir && !atteintes.has(c));
	for (const c of retirees) zip.remove(c);
	const doc = await lireXml(zip, '[Content_Types].xml');
	for (const o of [...doc.getElementsByTagNameNS(NS.ct, 'Override')]) {
		if (!atteintes.has(o.getAttribute('PartName').slice(1))) o.parentNode.removeChild(o);
	}
	ecrireXml(zip, '[Content_Types].xml', doc);
	return retirees;
}

/** Propriétés du document : titre, langue, date, commit du site (traçabilité du contenu). */
export function ecrireProprietes(zip, { titre, langue, date, commit }, nbDiapos) {
	const quand = date.toISOString().replace(/\.\d{3}Z$/, 'Z');
	zip.file(
		'docProps/core.xml',
		`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${echapperXml(titre)}</dc:title><dc:creator>LINAGORA</dc:creator><dc:description>${echapperXml(`Généré par Twake Academy depuis le commit ${commit}.`)}</dc:description><dc:language>${echapperXml(langue)}</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${quand}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${quand}</dcterms:modified></cp:coreProperties>`
	);
	zip.file(
		'docProps/app.xml',
		`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Twake Academy</Application><PresentationFormat>On-screen Show (16:9)</PresentationFormat><Slides>${nbDiapos}</Slides><Notes>${nbDiapos}</Notes><HiddenSlides>0</HiddenSlides></Properties>`
	);
}
