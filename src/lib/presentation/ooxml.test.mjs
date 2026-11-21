import { test } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
	TYPES_REL, cheminRels, partieDeRels, resoudreCible, cibleRelative, ouvrir, lireRels, ecrireRels,
	prochainId, declarerType, nettoyer, echapperXml, ecrireProprietes,
} from './ooxml.mjs';

const rels = (liste) =>
	`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${liste
		.map(([id, type, cible, externe]) => `<Relationship Id="${id}" Type="${type}" Target="${cible}"${externe ? ' TargetMode="External"' : ''}/>`)
		.join('')}</Relationships>`;
const SLD = '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>';

/** Paquet minimal : une diapo reliée, une diapo et une image orphelines. */
async function paquet() {
	const z = new JSZip();
	z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>');
	z.file('_rels/.rels', rels([['rId1', TYPES_REL.officeDocument, 'ppt/presentation.xml']]));
	z.file('ppt/presentation.xml', '<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>');
	z.file('ppt/_rels/presentation.xml.rels', rels([['rId1', TYPES_REL.slide, 'slides/slide1.xml']]));
	z.file('ppt/slides/slide1.xml', SLD);
	z.file('ppt/slides/_rels/slide1.xml.rels', rels([['rId1', TYPES_REL.image, '../media/a.png'], ['rId2', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', 'https://twake.ai', true]]));
	z.file('ppt/slides/slide2.xml', SLD);
	z.file('ppt/media/a.png', new Uint8Array([1]));
	z.file('ppt/media/b.png', new Uint8Array([2]));
	return ouvrir(await z.generateAsync({ type: 'uint8array' }));
}

test('chemins des parties et des relations', () => {
	assert.equal(cheminRels('ppt/slides/slide1.xml'), 'ppt/slides/_rels/slide1.xml.rels');
	assert.equal(cheminRels(''), '_rels/.rels');
	assert.equal(partieDeRels('ppt/slides/_rels/slide1.xml.rels'), 'ppt/slides/slide1.xml');
	assert.equal(partieDeRels('_rels/.rels'), '');
	assert.equal(resoudreCible('ppt/slides/slide1.xml', '../media/a.png'), 'ppt/media/a.png');
	assert.equal(resoudreCible('ppt/slides/slide1.xml', '/ppt/media/a.png'), 'ppt/media/a.png');
	assert.equal(resoudreCible('', 'ppt/presentation.xml'), 'ppt/presentation.xml');
	assert.equal(cibleRelative('ppt/slides/slide1.xml', 'ppt/media/a.png'), '../media/a.png');
	assert.equal(cibleRelative('ppt/presentation.xml', 'ppt/slides/slide1.xml'), 'slides/slide1.xml');
	assert.equal(cibleRelative('ppt/notesSlides/notes1.xml', 'ppt/slides/diapo1.xml'), '../slides/diapo1.xml');
	assert.equal(cibleRelative('', 'ppt/presentation.xml'), 'ppt/presentation.xml');
});

test('relations : lecture, écriture, identifiant libre', async () => {
	const zip = await paquet();
	const r = await lireRels(zip, 'ppt/slides/slide1.xml');
	assert.deepEqual(r.map((x) => [x.id, x.cible, x.externe]), [['rId1', 'ppt/media/a.png', false], ['rId2', 'https://twake.ai', true]]);
	assert.equal(prochainId(r), 'rId3');
	ecrireRels(zip, 'ppt/slides/slide9.xml', [{ id: 'rId1', type: TYPES_REL.image, cible: 'ppt/media/a.png' }]);
	assert.match(await zip.file('ppt/slides/_rels/slide9.xml.rels').async('string'), /Target="\.\.\/media\/a\.png"/);
	assert.deepEqual(await lireRels(zip, 'ppt/slides/absente.xml'), []);
});

test('types de contenu : extension et partie déclarées une seule fois, sans préfixe', async () => {
	const zip = await paquet();
	for (let i = 0; i < 2; i++) {
		await declarerType(zip, { extension: 'jpg', type: 'image/jpeg' });
		await declarerType(zip, { partie: 'ppt/slides/diapo1.xml', type: 'application/x-test' });
	}
	const xml = await zip.file('[Content_Types].xml').async('string');
	assert.equal(xml.match(/Extension="jpg"/g).length, 1);
	assert.equal(xml.match(/PartName="\/ppt\/slides\/diapo1\.xml"/g).length, 1);
	assert.doesNotMatch(xml, /<\w+:(Override|Default)/);
});

test('nettoyer retire les parties orphelines et leurs types', async () => {
	const zip = await paquet();
	const retirees = await nettoyer(zip);
	assert.deepEqual(retirees.sort(), ['ppt/media/b.png', 'ppt/slides/slide2.xml']);
	assert.ok(zip.file('ppt/media/a.png'));
	const xml = await zip.file('[Content_Types].xml').async('string');
	assert.doesNotMatch(xml, /slide2\.xml/);
	assert.match(xml, /slide1\.xml/);
});

test('échappement XML', () => {
	assert.equal(echapperXml('R&D <"x">'), 'R&amp;D &lt;&quot;x&quot;&gt;');
});

test('propriétés du document', async () => {
	const zip = await paquet();
	ecrireProprietes(zip, { titre: 'Twake & co', langue: 'fr', date: new Date('2026-11-21T10:00:00Z'), commit: 'abc123' }, 5);
	const core = await zip.file('docProps/core.xml').async('string');
	assert.match(core, /<dc:title>Twake &amp; co<\/dc:title>/);
	assert.match(core, /abc123/);
	assert.match(core, /2026-11-21T10:00:00Z/);
	assert.match(await zip.file('docProps/app.xml').async('string'), /<Slides>5<\/Slides>/);
});
