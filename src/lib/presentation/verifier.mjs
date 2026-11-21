// Relecture d'un .pptx : types de contenu, relations, repères non remplis, textes et notes des diapos.
import { NS, TYPES_REL, ouvrir, lireXml, lireRels, partieDeRels } from './ooxml.mjs';

const texteDe = (doc) =>
	[...doc.getElementsByTagNameNS(NS.a, 'p')]
		.map((p) => [...p.getElementsByTagNameNS(NS.a, 't')].map((t) => t.textContent).join(''))
		.filter(Boolean)
		.join('\n');

export async function verifierPptx(octets) {
	const zip = await ouvrir(octets);
	const problemes = [];
	const types = await lireXml(zip, '[Content_Types].xml');
	const overrides = new Set([...types.getElementsByTagNameNS(NS.ct, 'Override')].map((o) => o.getAttribute('PartName').slice(1)));
	const defauts = new Set([...types.getElementsByTagNameNS(NS.ct, 'Default')].map((d) => d.getAttribute('Extension').toLowerCase()));
	const fichiers = Object.keys(zip.files).filter((c) => !zip.files[c].dir);
	for (const c of fichiers) {
		if (c !== '[Content_Types].xml' && !overrides.has(c) && !defauts.has(c.split('.').pop().toLowerCase())) problemes.push(`type de contenu manquant : ${c}`);
	}
	for (const c of overrides) if (!zip.file(c)) problemes.push(`type déclaré pour une partie absente : ${c}`);
	for (const c of fichiers.filter((f) => f.endsWith('.rels'))) {
		const partie = partieDeRels(c);
		for (const r of await lireRels(zip, partie)) {
			if (!r.externe && !zip.file(r.cible)) problemes.push(`relation cassée : ${partie || '(racine)'} → ${r.cible}`);
		}
	}
	// Chaque r:embed, r:id ou r:link d'une partie XML renvoie à une relation de cette partie (sinon PowerPoint répare).
	for (const c of fichiers.filter((f) => f.endsWith('.xml'))) {
		const xml = await zip.file(c).async('string');
		const ids = new Set((await lireRels(zip, c)).map((r) => r.id));
		for (const [, id] of xml.matchAll(/\br:(?:embed|id|link|pict)="([^"]+)"/g)) {
			if (!ids.has(id)) problemes.push(`relation inconnue ${id} dans ${c}`);
		}
	}
	const pres = await lireXml(zip, 'ppt/presentation.xml');
	const presRels = await lireRels(zip, 'ppt/presentation.xml');
	const diapos = [];
	const vus = new Set();
	for (const s of [...pres.getElementsByTagNameNS(NS.p, 'sldId')]) {
		const id = Number(s.getAttribute('id'));
		if (vus.has(id)) problemes.push(`identifiant de diapo en double : ${id}`);
		if (!(id >= 256)) problemes.push(`identifiant de diapo invalide (256 au moins) : ${s.getAttribute('id')}`);
		vus.add(id);
		const partie = presRels.find((r) => r.id === s.getAttributeNS(NS.r, 'id'))?.cible;
		if (!partie || !zip.file(partie)) {
			problemes.push(`diapo introuvable : ${s.getAttribute('id')}`);
			continue;
		}
		if ((await zip.file(partie).async('string')).includes('{{')) problemes.push(`repère non rempli dans ${partie}`);
		const notesRel = (await lireRels(zip, partie)).find((r) => r.type === TYPES_REL.notesSlide);
		diapos.push({ partie, texte: texteDe(await lireXml(zip, partie)), notes: notesRel ? texteDe(await lireXml(zip, notesRel.cible)) : '' });
	}
	return { diapos, problemes };
}
