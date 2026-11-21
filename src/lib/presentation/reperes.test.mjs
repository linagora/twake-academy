import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import { NS, serialiser } from './ooxml.mjs';
import { valeur, remplirReperes, ecrireParagraphe } from './reperes.mjs';

const sld = (formes) =>
	new DOMParser().parseFromString(`<p:sld xmlns:p="${NS.p}" xmlns:a="${NS.a}" xmlns:r="${NS.r}"><p:cSld><p:spTree>${formes}</p:spTree></p:cSld></p:sld>`, 'text/xml');
const sp = (nom, ...paras) =>
	`<p:sp><p:nvSpPr><p:cNvPr id="2" name="${nom}"/></p:nvSpPr><p:txBody>${paras.map((t) => `<a:p><a:r><a:rPr b="1"/><a:t>${t}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`;
const pic = (nom) =>
	`<p:pic><p:nvPicPr><p:cNvPr id="3" name="${nom}" descr="ancien.png"/></p:nvPicPr><p:blipFill><a:blip r:embed="rId9"/></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="100" cy="100"/></a:xfrm></p:spPr></p:pic>`;
const textes = (doc) => [...doc.getElementsByTagNameNS(NS.a, 'p')].map((p) => [...p.getElementsByTagNameNS(NS.a, 't')].map((t) => t.textContent).join(''));
const noms = (doc) => [...doc.getElementsByTagNameNS(NS.p, 'cNvPr')].map((e) => e.getAttribute('name'));
const image = { octets: new Uint8Array([1]), nom: 'logo.png' };

test('valeur : chemin pointé, indices à partir de 1', () => {
	assert.equal(valeur({ cartes: [{ titre: 'A' }, { titre: 'B' }] }, 'cartes.2.titre'), 'B');
	assert.equal(valeur({ t: { devise: 'D' } }, 't.devise'), 'D');
	assert.equal(valeur({}, 'encart.titre'), undefined);
});

test('remplace un repère et échappe le texte à l’enregistrement', () => {
	const doc = sld(sp('Titre', '{{titre}}'));
	remplirReperes(doc, { titre: 'R&D <ouverte> "libre"' }, 'test');
	assert.deepEqual(textes(doc), ['R&D <ouverte> "libre"']);
	assert.match(serialiser(doc), /R&amp;D &lt;ouverte>|R&amp;D &lt;ouverte&gt;/);
});

test('un repère seul duplique son paragraphe par ligne, mise en forme gardée', () => {
	const doc = sld(sp('Liste', '{{points}}') + sp('Texte', '{{texte}}'));
	remplirReperes(doc, { points: ['Un', 'Deux'], texte: 'Ligne 1\n\nLigne 2' }, 'test');
	assert.deepEqual(textes(doc), ['Un', 'Deux', 'Ligne 1', 'Ligne 2']);
	assert.equal(doc.getElementsByTagNameNS(NS.a, 'rPr').length, 4);
});

test('repère au milieu d’un texte, chemin indexé', () => {
	const doc = sld(sp('Page', 'Page {{page}}') + sp('Carte', '{{cartes.2.titre}}'));
	remplirReperes(doc, { page: '3', cartes: [{ titre: 'A' }, { titre: 'B' }] }, 'test');
	assert.deepEqual(textes(doc), ['Page 3', 'B']);
});

test('forme si: retirée sans valeur, gardée et renommée avec', () => {
	const doc = sld(sp('si:encart', '{{encart.titre}}') + sp('si:texte', '{{texte}}'));
	remplirReperes(doc, { texte: 'Bonjour' }, 'test');
	assert.deepEqual(textes(doc), ['Bonjour']);
	assert.deepEqual(noms(doc), ['texte']);
});

test('images : obligatoires {{…}}, facultatives si:, renommées, descr retirée', () => {
	const doc = sld(pic('{{logo}}') + pic('si:photo') + pic('si:absente'));
	const images = remplirReperes(doc, { logo: image, photo: image }, 'test');
	assert.equal(images.length, 2);
	assert.deepEqual(noms(doc), ['logo', 'photo']);
	assert.ok(images.every(({ forme }) => !forme.getElementsByTagNameNS(NS.p, 'cNvPr')[0].hasAttribute('descr')));
});

test('erreurs explicites : image, repère, valeur non textuelle', () => {
	assert.throws(() => remplirReperes(sld(pic('{{logo}}')), {}, 'fr/modules/mail#mail'), /fr\/modules\/mail#mail : image « logo » manquante/);
	assert.throws(() => remplirReperes(sld(sp('S', '{{sous_titre}}')), {}, 'p#d'), /p#d : repère « sous_titre » sans valeur/);
	assert.throws(() => remplirReperes(sld(sp('S', 'Voir {{encart}}')), { encart: { titre: 'x' } }, 'p#d'), /repère « encart » sans valeur texte/);
});

test('ecrireParagraphe garde la mise en forme dominante (le run le plus long), pas un mot en gras', () => {
	const doc = new DOMParser().parseFromString(`<a:p xmlns:a="${NS.a}"><a:r><a:rPr b="1"/><a:t>Twake Mail</a:t></a:r><a:r><a:rPr b="0"/><a:t> est construit sur le serveur </a:t></a:r><a:r><a:rPr b="1"/><a:t>Apache James</a:t></a:r></a:p>`, 'text/xml');
	ecrireParagraphe(doc.documentElement, '{{texte}}');
	assert.equal(serialiser(doc), `<a:p xmlns:a="${NS.a}"><a:r><a:rPr b="0"/><a:t>{{texte}}</a:t></a:r></a:p>`);
});

test('ecrireParagraphe retire les autres runs et les sauts de ligne', () => {
	const doc = new DOMParser().parseFromString(`<a:p xmlns:a="${NS.a}"><a:r><a:rPr sz="1200"/><a:t>Cloud souverain</a:t></a:r><a:br/><a:r><a:t>et</a:t></a:r></a:p>`, 'text/xml');
	ecrireParagraphe(doc.documentElement, '{{t.pilier_1}}');
	assert.equal(serialiser(doc), `<a:p xmlns:a="${NS.a}"><a:r><a:rPr sz="1200"/><a:t>{{t.pilier_1}}</a:t></a:r></a:p>`);
});
