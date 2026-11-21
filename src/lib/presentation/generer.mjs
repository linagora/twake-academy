// Génère une présentation .pptx à partir du gabarit et d'une liste ordonnée de diapos chargées.
// Pur : tourne dans le navigateur (page de composition, étape 3) comme dans Node (npm run presentation, tests).
import {
	NS, TYPES_REL, TYPES_CONTENU, ouvrir, enregistrer, lireXml, ecrireXml, serialiser, lireRels, ecrireRels,
	prochainId, declarerType, nettoyer, ecrireProprietes, echapperXml,
} from './ooxml.mjs';
import { remplirReperes } from './reperes.mjs';
import { dimensionsImage, ajuster } from './images.mjs';

const TYPE_PAR_EXTENSION = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml' };

/** Diapo du gabarit à copier : module-3 ou module-4 selon le nombre de cartes. */
export function nomModele(diapo) {
	return diapo.gabarit === 'module' ? `module-${diapo.champs.cartes?.length ?? 0}` : diapo.gabarit;
}

export async function genererPresentation({ gabarits, diapos, textes, meta }) {
	const zip = await ouvrir(gabarits);
	const pres = await lireXml(zip, 'ppt/presentation.xml');
	const presRels = await lireRels(zip, 'ppt/presentation.xml');
	const modeles = await lireModeles(zip, pres, presRels);
	const ctx = {
		zip,
		langue: meta.langue,
		disposition: (await lireRels(zip, modeles.values().next().value)).find((r) => r.type === TYPES_REL.slideLayout).cible,
		notesMaster: presRels.find((r) => r.type === TYPES_REL.notesMaster).cible,
	};

	const parties = [];
	for (const [i, diapo] of diapos.entries()) {
		const n = i + 1;
		const champs = { ...diapo.champs, t: textes, page: String(n) };
		parties.push(diapo.gabarit === 'fixe' ? await importerFixe(ctx, diapo, n, champs) : await copierModele(ctx, modeles, diapo, n, champs));
	}

	// Liste des diapos : seulement les nouvelles ; les diapos du gabarit partent au nettoyage.
	const liste = pres.getElementsByTagNameNS(NS.p, 'sldIdLst')[0];
	while (liste.firstChild) liste.removeChild(liste.firstChild);
	const rels = presRels.filter((r) => r.type !== TYPES_REL.slide);
	parties.forEach((partie, i) => {
		const id = prochainId(rels);
		rels.push({ id, type: TYPES_REL.slide, cible: partie });
		const e = pres.createElementNS(NS.p, 'p:sldId');
		e.setAttribute('id', String(256 + i));
		e.setAttributeNS(NS.r, 'r:id', id);
		liste.appendChild(e);
	});
	ecrireXml(zip, 'ppt/presentation.xml', pres);
	ecrireRels(zip, 'ppt/presentation.xml', rels);
	ecrireProprietes(zip, meta, parties.length);
	await nettoyer(zip);
	return enregistrer(zip);
}

/** Diapos du gabarit par nom (<p:cSld name="…">, posé par construire-gabarits.mjs). */
async function lireModeles(zip, pres, presRels) {
	const modeles = new Map();
	for (const s of [...pres.getElementsByTagNameNS(NS.p, 'sldId')]) {
		const partie = presRels.find((r) => r.id === s.getAttributeNS(NS.r, 'id')).cible;
		modeles.set((await lireXml(zip, partie)).getElementsByTagNameNS(NS.p, 'cSld')[0].getAttribute('name'), partie);
	}
	return modeles;
}

async function copierModele(ctx, modeles, diapo, n, champs) {
	const nom = nomModele(diapo);
	const source = modeles.get(nom);
	if (!source) throw new Error(`${diapo.source} : gabarit « ${nom} » absent de gabarits.pptx`);
	const doc = await lireXml(ctx.zip, source);
	const rels = (await lireRels(ctx.zip, source)).filter((r) => r.type !== TYPES_REL.notesSlide);
	const images = remplirReperes(doc, champs, diapo.source);
	for (const [k, { forme, image }] of images.entries()) await poserImage(ctx, rels, forme, image, `${n}-${k + 1}`);
	return finaliser(ctx, doc, rels, n, champs.notes, diapo.source);
}

async function importerFixe(ctx, diapo, n, champs) {
	const fixe = await ouvrir(diapo.fixe);
	const sldId = (await lireXml(fixe, 'ppt/presentation.xml')).getElementsByTagNameNS(NS.p, 'sldId')[0];
	if (!sldId) throw new Error(`${diapo.source} : la diapo fixe ne contient aucune diapo`);
	const source = (await lireRels(fixe, 'ppt/presentation.xml')).find((r) => r.id === sldId.getAttributeNS(NS.r, 'id')).cible;
	const doc = await lireXml(fixe, source);
	const rels = [];
	let notes = '';
	for (const r of await lireRels(fixe, source)) {
		if (r.externe) rels.push(r);
		else if (r.type === TYPES_REL.slideLayout) rels.push({ ...r, cible: ctx.disposition }); // même masque que le gabarit
		else if (r.type === TYPES_REL.notesSlide) notes = texteNotes(await lireXml(fixe, r.cible));
		else if (r.type === TYPES_REL.image) {
			const extension = r.cible.split('.').pop().toLowerCase();
			if (!TYPE_PAR_EXTENSION[extension]) throw new Error(`${diapo.source} : image « ${r.cible} » dans un format non pris en charge`);
			const media = `ppt/media/fixe-${n}-${r.cible.split('/').pop()}`;
			ctx.zip.file(media, await fixe.file(r.cible).async('uint8array'));
			await declarerType(ctx.zip, { extension, type: TYPE_PAR_EXTENSION[extension] });
			rels.push({ ...r, cible: media });
		} else throw new Error(`${diapo.source} : relation « ${r.type.split('/').pop()} » non prise en charge dans une diapo fixe`);
	}
	remplirReperes(doc, champs, diapo.source);
	return finaliser(ctx, doc, rels, n, champs.notes ?? notes, diapo.source);
}

async function finaliser(ctx, doc, rels, n, notes, source) {
	const partie = `ppt/slides/diapo${n}.xml`;
	const xml = serialiser(doc);
	// Repère que le remplissage n'a pas reconnu (coupé entre deux runs par une retouche du gabarit, par exemple).
	const reste = /\{\{[^}]*\}?\}?/.exec(xml);
	if (reste) throw new Error(`${source} : repère non rempli dans la diapo (« ${reste[0]} ») ; vérifier le gabarit`);
	await ajouterNotes(ctx, partie, rels, notes, n);
	ecrireXml(ctx.zip, partie, doc);
	// Relations d'image devenues inutiles (images remplacées, formes retirées).
	ecrireRels(ctx.zip, partie, rels.filter((r) => r.type !== TYPES_REL.image || xml.includes(`"${r.id}"`)));
	await declarerType(ctx.zip, { partie, type: TYPES_CONTENU.slide });
	return partie;
}

async function poserImage(ctx, rels, forme, image, suffixe) {
	const dim = dimensionsImage(image.octets);
	const media = `ppt/media/academy-${suffixe}.${dim.extension}`;
	ctx.zip.file(media, image.octets);
	await declarerType(ctx.zip, { extension: dim.extension, type: dim.type });
	const id = prochainId(rels);
	rels.push({ id, type: TYPES_REL.image, cible: media });
	const blip = forme.getElementsByTagNameNS(NS.a, 'blip')[0];
	blip.setAttributeNS(NS.r, 'r:embed', id);
	for (const e of [...blip.getElementsByTagNameNS(NS.a, 'extLst')]) e.parentNode.removeChild(e); // variante SVG de l'ancienne image
	for (const e of [...forme.getElementsByTagNameNS(NS.a, 'srcRect')]) e.parentNode.removeChild(e); // recadrage de l'ancienne image
	const xfrm = forme.getElementsByTagNameNS(NS.a, 'xfrm')[0];
	const off = xfrm.getElementsByTagNameNS(NS.a, 'off')[0];
	const ext = xfrm.getElementsByTagNameNS(NS.a, 'ext')[0];
	const r = ajuster({ x: +off.getAttribute('x'), y: +off.getAttribute('y'), cx: +ext.getAttribute('cx'), cy: +ext.getAttribute('cy') }, dim);
	off.setAttribute('x', String(r.x));
	off.setAttribute('y', String(r.y));
	ext.setAttribute('cx', String(r.cx));
	ext.setAttribute('cy', String(r.cy));
}

/** Page de notes de la diapo (même structure que celles de la V7). */
async function ajouterNotes(ctx, partieDiapo, rels, texte, n) {
	const partie = `ppt/notesSlides/notes${n}.xml`;
	const lignes = String(texte ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
	const paragraphes = lignes.length
		? lignes.map((l) => `<a:p><a:r><a:rPr lang="${ctx.langue}"/><a:t>${echapperXml(l)}</a:t></a:r></a:p>`).join('')
		: '<a:p><a:endParaRPr/></a:p>';
	ctx.zip.file(
		partie,
		`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:notes xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="3"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paragraphes}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`
	);
	ecrireRels(ctx.zip, partie, [
		{ id: 'rId1', type: TYPES_REL.notesMaster, cible: ctx.notesMaster },
		{ id: 'rId2', type: TYPES_REL.slide, cible: partieDiapo },
	]);
	await declarerType(ctx.zip, { partie, type: TYPES_CONTENU.notesSlide });
	rels.push({ id: prochainId(rels), type: TYPES_REL.notesSlide, cible: partie });
}

/** Texte de la zone de notes d'une page de notes existante. */
function texteNotes(doc) {
	const corps = [...doc.getElementsByTagNameNS(NS.p, 'sp')].find((sp) => sp.getElementsByTagNameNS(NS.p, 'ph')[0]?.getAttribute('type') === 'body');
	if (!corps) return '';
	return [...corps.getElementsByTagNameNS(NS.a, 'p')].map((p) => [...p.getElementsByTagNameNS(NS.a, 't')].map((t) => t.textContent).join('')).join('\n');
}
