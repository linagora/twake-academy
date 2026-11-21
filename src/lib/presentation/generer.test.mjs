import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { genererPresentation } from './generer.mjs';
import { verifierPptx } from './verifier.mjs';
import { ouvrir, lireXml, NS } from './ooxml.mjs';
import { dimensionsImage } from './images.mjs';

const lire = async (chemin) => new Uint8Array(await readFile(new URL(`../../../${chemin}`, import.meta.url)));
const img = async (chemin) => ({ octets: await lire(chemin), nom: chemin.split('/').pop() });
const textes = { devise: 'Devise', pilier_1: 'P1', pilier_2: 'P2', pilier_3: 'P3', pilier_4: 'P4' };
const meta = { titre: 'Test', langue: 'fr', date: new Date('2026-11-21T10:00:00Z'), commit: 'abc123' };

async function diapos() {
	const icone = await img('presentation/icones/eclair.png');
	const carte = (n) => ({ icone, titre: `Carte ${n}`, texte: `Texte de la carte ${n}` });
	const images = [await img('src/content/docs/fr/modules/mail/apercu-mobile.png'), await img('src/content/docs/fr/modules/mail/apercu-web.png')];
	return {
		couverture: { source: 'test#couverture', gabarit: 'couverture', champs: { surtitre: 'PRÉSENTATION', titre: 'La suite collaborative', accent: 'souveraine', texte: 'R&D <ouverte>', notes: 'Note de couverture' } },
		intercalaire: { source: 'test#intercalaire', gabarit: 'intercalaire', champs: { numero: '01', titre: 'Twake\nWorkplace', sous_titre: 'La suite', photo: await img('presentation/photos/workplace.png') } },
		m3: { source: 'test#m3', gabarit: 'module', champs: { titre: 'Module trois', sous_titre: 'Sous-titre', texte: 'Ligne 1\nLigne 2', images, legendes: ['Mobile', 'Web'], cartes: [1, 2, 3].map(carte), logo: await img('presentation/logos/mail.png') } },
		m4: { source: 'test#m4', gabarit: 'module', champs: { titre: 'Module quatre', sous_titre: 'Sous-titre', points: ['Point A', 'Point B'], encart: { titre: 'B2C', valeur: '60 000+', texte: 'utilisateurs' }, images, legendes: ['Mobile', 'Web'], cartes: [1, 2, 3, 4].map(carte), logo: await img('presentation/logos/drive.png') } },
		fixe: { source: 'test#fixe', gabarit: 'fixe', champs: {}, fixe: await lire('src/content/docs/fr/technologie/twake-iam/schema.pptx') },
	};
}
const generer = async (liste) => genererPresentation({ gabarits: await lire('presentation/gabarits.pptx'), diapos: liste, textes, meta });

test('génère une présentation valide, dans l’ordre demandé, avec ses notes', async () => {
	const d = await diapos();
	const v = await verifierPptx(await generer([d.couverture, d.intercalaire, d.m3, d.m4, d.fixe]));
	assert.deepEqual(v.problemes, []);
	assert.equal(v.diapos.length, 5);
	assert.match(v.diapos[0].texte, /La suite collaborative\nsouveraine/);
	assert.match(v.diapos[0].texte, /R&D <ouverte>/);
	assert.match(v.diapos[1].texte, /Twake\nWorkplace/);
	assert.match(v.diapos[2].texte, /Module trois/);
	assert.match(v.diapos[2].texte, /Ligne 1\nLigne 2/);
	assert.match(v.diapos[3].texte, /Point A\nPoint B/);
	assert.match(v.diapos[3].texte, /60 000\+/);
	assert.match(v.diapos[4].texte, /Twake IAM/);
	assert.equal(v.diapos[0].notes, 'Note de couverture');
	assert.notEqual(v.diapos[4].notes, '');
});

test('formes facultatives : retirées sans valeur', async () => {
	const d = await diapos();
	const sansEncart = { ...d.m4, champs: { ...d.m4.champs, encart: undefined } };
	const v = await verifierPptx(await generer([d.m3, sansEncart]));
	assert.deepEqual(v.problemes, []);
	assert.doesNotMatch(v.diapos[0].texte, /Point/);
	assert.doesNotMatch(v.diapos[1].texte, /B2C/);
});

test('même diapo et même icône deux fois : aucun média écrasé', async () => {
	const d = await diapos();
	const octets = await generer([d.m3, d.m3, d.m4]);
	const v = await verifierPptx(octets);
	assert.deepEqual(v.problemes, []);
	assert.equal(v.diapos.length, 3);
	const zip = await ouvrir(octets);
	const medias = Object.keys(zip.files).filter((c) => c.startsWith('ppt/media/academy-'));
	assert.equal(new Set(medias).size, medias.length);
	assert.ok(medias.length >= 2 * (3 + 2 + 1) + (4 + 2 + 1));
});

test('les images gardent leurs proportions', async () => {
	const d = await diapos();
	const zip = await ouvrir(await generer([d.m3]));
	const doc = await lireXml(zip, 'ppt/slides/diapo1.xml');
	const pic = [...doc.getElementsByTagNameNS(NS.p, 'pic')].find((p) => p.getElementsByTagNameNS(NS.p, 'cNvPr')[0].getAttribute('name') === 'images.1');
	const ext = pic.getElementsByTagNameNS(NS.a, 'ext')[0];
	const { largeur, hauteur } = dimensionsImage(d.m3.champs.images[0].octets);
	assert.ok(Math.abs(Number(ext.getAttribute('cx')) / Number(ext.getAttribute('cy')) - largeur / hauteur) < 0.01);
});

test('erreurs explicites : gabarit absent, image manquante', async () => {
	const d = await diapos();
	await assert.rejects(generer([{ ...d.m3, champs: { ...d.m3.champs, cartes: d.m3.champs.cartes.slice(0, 2) } }]), /test#m3 : gabarit « module-2 » absent/);
	await assert.rejects(generer([{ ...d.m3, champs: { ...d.m3.champs, logo: undefined } }]), /test#m3 : image « logo » manquante/);
});

test('propriétés : titre, commit, nombre de diapos', async () => {
	const d = await diapos();
	const zip = await ouvrir(await generer([d.couverture, d.m3]));
	assert.match(await zip.file('docProps/core.xml').async('string'), /abc123/);
	assert.match(await zip.file('docProps/app.xml').async('string'), /<Slides>2<\/Slides>/);
});

test('vérificateur : relation inconnue et identifiant de diapo en double signalés', async () => {
	const d = await diapos();
	const zip = await ouvrir(await generer([d.m3, d.m4]));
	const xml = await zip.file('ppt/slides/diapo1.xml').async('string');
	zip.file('ppt/slides/diapo1.xml', xml.replace(/r:embed="rId\d+"/, 'r:embed="rId999"'));
	const pres = await zip.file('ppt/presentation.xml').async('string');
	zip.file('ppt/presentation.xml', pres.replace('id="257"', 'id="256"'));
	const v = await verifierPptx(await zip.generateAsync({ type: 'uint8array' }));
	assert.ok(v.problemes.some((p) => /relation inconnue rId999 dans ppt\/slides\/diapo1\.xml/.test(p)), v.problemes.join('\n'));
	assert.ok(v.problemes.some((p) => /identifiant de diapo en double : 256/.test(p)), v.problemes.join('\n'));
});

test('un repère coupé en deux runs (gabarit retouché) lève une erreur, pas un texte {{…}} dans la diapo', async () => {
	const d = await diapos();
	const zip = await ouvrir(await lire('presentation/gabarits.pptx'));
	const chemin = Object.keys(zip.files).find((c) => /^ppt\/slides\/[^/]+\.xml$/.test(c) && c.includes('slide22'));
	const xml = await zip.file(chemin).async('string');
	zip.file(chemin, xml.replace('<a:t>{{sous_titre}}</a:t>', '<a:t>Voir {{sous_</a:t></a:r><a:r><a:t>titre}}</a:t>'));
	const gabarits = await zip.generateAsync({ type: 'uint8array' });
	await assert.rejects(genererPresentation({ gabarits, diapos: [d.m3], textes, meta }), /test#m3 : repère non rempli/);
});
