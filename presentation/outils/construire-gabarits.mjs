#!/usr/bin/env node
// Construit, à partir de la présentation V7 (fichiers hors dépôt) :
//   presentation/gabarits.pptx, les logos, icônes et photos, les diapos fixes et les captures des pages pilotes.
//
//   node presentation/outils/construire-gabarits.mjs --fr "temp/Twake.ai - presentation generale FULL - FR V7.pptx" \
//        --en "temp/Twake.ai - general presentation FULL - EN V7.pptx"
//
// À relancer seulement pour repartir de la V7 : ensuite, gabarits.pptx se retouche dans OnlyOffice.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import {
	NS, TYPES_REL, ouvrir, enregistrer, lireXml, ecrireXml, serialiser, lireRels, ecrireRels, nettoyer, ecrireProprietes,
} from '../../src/lib/presentation/ooxml.mjs';
import { ecrireParagraphe } from '../../src/lib/presentation/reperes.mjs';
import { GABARITS, FIXES, IMAGES } from './correspondance-v7.mjs';

const { values } = parseArgs({ options: { fr: { type: 'string' }, en: { type: 'string' } } });
if (!values.fr || !values.en) {
	console.error('Usage : node presentation/outils/construire-gabarits.mjs --fr <V7 FR.pptx> --en <V7 EN.pptx>');
	process.exit(1);
}
const sources = { fr: await readFile(values.fr), en: await readFile(values.en) };

/** Parties des diapos, dans l'ordre de la présentation (index 0 = diapo 1). */
async function partiesDiapos(zip) {
	const pres = await lireXml(zip, 'ppt/presentation.xml');
	const rels = await lireRels(zip, 'ppt/presentation.xml');
	return [...pres.getElementsByTagNameNS(NS.p, 'sldId')].map((s) => rels.find((r) => r.id === s.getAttributeNS(NS.r, 'id')).cible);
}

/** Copie du paquet réduite aux diapos demandées (numéros V7), dans cet ordre. */
async function extraire(octets, numeros, titre) {
	const zip = await ouvrir(octets);
	const toutes = await partiesDiapos(zip);
	const garder = numeros.map((n) => toutes[n - 1] ?? (() => { throw new Error(`Diapo ${n} absente de la V7`); })());
	const pres = await lireXml(zip, 'ppt/presentation.xml');
	const rels = await lireRels(zip, 'ppt/presentation.xml');
	const liste = pres.getElementsByTagNameNS(NS.p, 'sldIdLst')[0];
	const parPartie = new Map([...liste.getElementsByTagNameNS(NS.p, 'sldId')].map((e) => [rels.find((r) => r.id === e.getAttributeNS(NS.r, 'id')).cible, e]));
	while (liste.firstChild) liste.removeChild(liste.firstChild);
	for (const p of garder) liste.appendChild(parPartie.get(p));
	ecrireXml(zip, 'ppt/presentation.xml', pres);
	ecrireRels(zip, 'ppt/presentation.xml', rels.filter((r) => r.type !== TYPES_REL.slide || garder.includes(r.cible)));
	ecrireProprietes(zip, { titre, langue: 'fr', date: new Date(), commit: 'V7' }, garder.length);
	await nettoyer(zip);
	return { zip, parties: garder };
}

const proprietes = (f) => f.getElementsByTagNameNS(NS.p, 'cNvPr')[0];

/** La forme de ce nom, unique dans la diapo. */
function forme(doc, nom, ou) {
	const trouvees = ['sp', 'pic', 'cxnSp'].flatMap((t) => [...doc.getElementsByTagNameNS(NS.p, t)]).filter((f) => proprietes(f)?.getAttribute('name') === nom);
	if (trouvees.length !== 1) throw new Error(`${ou} : ${trouvees.length} forme(s) nommée(s) « ${nom} »`);
	return trouvees[0];
}

/** Applique une correspondance : imports, repères, renommages, suppressions, nom de la diapo. */
async function appliquer(zip, partie, c, docsV7) {
	const doc = await lireXml(zip, partie);
	const ou = `${partie} (${c.nom ?? `diapo ${c.diapo}`})`;
	for (const imp of c.importer ?? []) {
		const copie = doc.importNode(forme(docsV7.get(imp.depuis), imp.forme, `diapo ${imp.depuis}`), true);
		if (serialiser(copie).includes('r:embed')) throw new Error(`${ou} : la forme importée « ${imp.forme} » contient une image`);
		const place = forme(doc, imp.place, ou);
		const [cadre] = copie.getElementsByTagNameNS(NS.a, 'xfrm');
		cadre.parentNode.replaceChild(place.getElementsByTagNameNS(NS.a, 'xfrm')[0].cloneNode(true), cadre);
		const ids = [...doc.getElementsByTagNameNS(NS.p, 'cNvPr')].map((e) => Number(e.getAttribute('id')) || 0);
		proprietes(copie).setAttribute('id', String(Math.max(...ids) + 1));
		proprietes(copie).setAttribute('name', imp.nom);
		place.parentNode.appendChild(copie);
	}
	for (const [nom, reperes] of Object.entries(c.reperes ?? {})) {
		const liste = Array.isArray(reperes) ? reperes : [reperes];
		const paras = [...forme(doc, nom, ou).getElementsByTagNameNS(NS.a, 'p')];
		if (paras.length < liste.length) throw new Error(`${ou} : « ${nom} » a ${paras.length} paragraphe(s) pour ${liste.length} repère(s)`);
		paras.forEach((p, i) => (i < liste.length ? ecrireParagraphe(p, liste[i]) : p.parentNode.removeChild(p)));
	}
	for (const [nom, nouveau] of Object.entries(c.noms ?? {})) proprietes(forme(doc, nom, ou)).setAttribute('name', nouveau);
	for (const nom of c.supprimer ?? []) {
		const f = forme(doc, nom, ou);
		f.parentNode.removeChild(f);
	}
	if (c.nom) doc.getElementsByTagNameNS(NS.p, 'cSld')[0].setAttribute('name', c.nom);
	ecrireXml(zip, partie, doc);
}

async function ecrire(chemin, octets) {
	await mkdir(dirname(chemin), { recursive: true });
	await writeFile(chemin, octets);
	console.log(`Écrit : ${chemin}`);
}

const v7 = { fr: await ouvrir(sources.fr), en: await ouvrir(sources.en) };
const partiesV7 = { fr: await partiesDiapos(v7.fr), en: await partiesDiapos(v7.en) };

// 1. Gabarits, depuis la V7 française.
const docsV7 = new Map();
for (const n of new Set(GABARITS.flatMap((g) => (g.importer ?? []).map((i) => i.depuis)))) docsV7.set(n, await lireXml(v7.fr, partiesV7.fr[n - 1]));
const gabarits = await extraire(sources.fr, GABARITS.map((g) => g.diapo), 'Twake.ai – gabarits');
for (const [i, g] of GABARITS.entries()) await appliquer(gabarits.zip, gabarits.parties[i], g, docsV7);
await ecrire('presentation/gabarits.pptx', await enregistrer(gabarits.zip));

// 2. Diapos fixes, en français et en anglais.
for (const f of FIXES) {
	for (const langue of ['fr', 'en']) {
		const fixe = await extraire(sources[langue], [f.diapo], 'Twake.ai – diapo fixe');
		await appliquer(fixe.zip, fixe.parties[0], f, new Map());
		await ecrire(f.sortie[langue], await enregistrer(fixe.zip));
	}
}

// 3. Images, réenregistrées sans métadonnées.
for (const img of IMAGES) {
	const langue = img.langue ?? 'fr';
	const partie = partiesV7[langue][img.diapo - 1];
	const blip = forme(await lireXml(v7[langue], partie), img.forme, `diapo ${img.diapo} (${langue})`).getElementsByTagNameNS(NS.a, 'blip')[0];
	const rel = (await lireRels(v7[langue], partie)).find((r) => r.id === blip.getAttributeNS(NS.r, 'embed'));
	await ecrire(img.sortie, await sharp(await v7[langue].file(rel.cible).async('nodebuffer')).png().toBuffer());
}
