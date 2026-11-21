# Présentation générée — étape 1 : moteur et pilote — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Générer, depuis les pages du site, un `.pptx` modifiable fidèle à la charte de la V7, avec cinq diapos pilotes (couverture, intercalaire, Mail, Drive, schéma Twake IAM en diapo fixe), en français et en anglais, par `npm run presentation`.

**Architecture:** Un gabarit `presentation/gabarits.pptx`, construit une fois à partir des diapos de la V7 (texte remplacé par des repères `{{…}}`), est rempli par un générateur JavaScript pur (JSZip + @xmldom/xmldom) qui copie les diapos du gabarit, pose textes, images et notes, importe les diapos fixes et assemble le paquet. Les pages portent leurs diapos (`diapos:` dans le frontmatter) ; `presentation/plan.yml` fixe l'ordre. Le site reste statique : la page de composition (étape 3) réutilisera le même générateur dans le navigateur.

**Tech Stack:** Node ≥ 22.23.4, Astro 7 + Starlight 0.43 (zod 4 via `astro/zod`), JSZip 3.10.2, @xmldom/xmldom 0.9.12, sharp (déjà présent), yaml (déjà présent), `node --test`, LibreOffice (`soffice`) et `pdftoppm` pour l'aperçu visuel.

**Spec:** `docs/superpowers/specs/2026-11-21-presentation-generee-design.md` (sections 2 à 5 et 8, étape 1).

## Global Constraints

- Node ≥ 22.23.4 ; gestionnaire npm ; dépendances ajoutées : `jszip@^3.10.2`, `@xmldom/xmldom@^0.9.12` (dans `dependencies` : l'étape 3 les embarque dans le navigateur, sans CDN).
- Le contenu interne ne doit jamais apparaître dans le build public ; aucun `.pptx` dans `dist/public/`.
- Ne rien inventer : chiffres, clients, fonctionnalités viennent de la V7 ou des sources du dépôt ; sinon `[À COMPLÉTER]`.
- Aucun média dans `public/`. Images à côté de leur page ou dans `presentation/`, sans métadonnées (`npm run check:images`).
- Les fichiers V7 restent hors du dépôt (`temp/` est ignoré par Git) ; la diapo 2 (coordonnées) n'est pas utilisée à cette étape.
- Code, commentaires, messages d'erreur et commits en français ; chaque commit se termine par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Commandes enchaînées avec `set -o pipefail`.
- Fin d'étape : `npm run check` vert, puis publication par `scripts/deploy-k8s.sh` seulement après l'accord de Michel sur le pilote.

## Review Focus

1. Caractères réservés XML (`&`, `<`, `>`, `"`) dans un texte de page : affichés tels quels, fichier valide. Testé en tâche 2 (repères) et tâche 5 (couverture « R&D <ouverte> »).
2. Capture JPEG progressive avec bloc EXIF, ou image de proportions différentes du cadre : dimensions lues, proportions gardées, image centrée. Testé en tâche 2 (`images.test.mjs`) et tâche 5 (rapport largeur/hauteur).
3. Même icône sur plusieurs diapos, même diapo deux fois dans une présentation : aucun média écrasé, aucune relation cassée. Testé en tâche 5.
4. Page anglaise existante mais sans la diapo demandée : reprise de la diapo française, signalée. Testé en tâche 6.
5. Sélection partielle : partie inconnue → erreur claire ; numéros d'intercalaire recommencés à 01. Testé en tâches 6 et 8.

## Structure des fichiers

| Fichier | Rôle |
|---|---|
| `src/lib/presentation/ooxml.mjs` | Paquet OOXML : ouvrir, enregistrer, XML, relations, types de contenu, nettoyage, propriétés |
| `src/lib/presentation/reperes.mjs` | Remplissage des repères `{{…}}` et formes `si:` d'une diapo |
| `src/lib/presentation/images.mjs` | Dimensions PNG/JPEG, ajustement d'une image dans son cadre |
| `src/lib/presentation/generer.mjs` | `genererPresentation()` : assemblage du `.pptx` |
| `src/lib/presentation/verifier.mjs` | `verifierPptx()` : relecture d'un `.pptx` (tests et contrôle) |
| `src/lib/presentation/schema.mjs` | Schéma zod du champ `diapos:` et longueurs maximales |
| `src/lib/presentation/audience.mjs` | Retrait de `diapos` des données hors build interne |
| `src/lib/presentation/manifeste.mjs` | `resoudrePlan()` : plan + pages → liste ordonnée de diapos |
| `src/lib/presentation/ressources.mjs` | `chargerRessources()` : chemins → octets |
| `scripts/presentation.mjs` | CLI `npm run presentation` |
| `presentation/outils/construire-gabarits.mjs` | Construction du gabarit, des diapos fixes et des images depuis la V7 |
| `presentation/outils/correspondance-v7.mjs` | Correspondance formes V7 → repères |
| `presentation/gabarits.pptx`, `presentation/textes.yml`, `presentation/plan.yml` | Gabarit, textes fixes par langue, plan |
| `presentation/{logos,icones,photos}/*.png` | Ressources graphiques tirées de la V7 |

---

### Task 1 : dépendances et bibliothèque OOXML

**Files:**
- Modify: `package.json` (dépendances)
- Create: `src/lib/presentation/ooxml.mjs`
- Test: `src/lib/presentation/ooxml.test.mjs`

**Interfaces:**
- Produces :
  - `NS` (`p`, `a`, `r`, `rel`, `ct`), `TYPES_REL` (`officeDocument`, `slide`, `slideLayout`, `notesSlide`, `notesMaster`, `image`), `TYPES_CONTENU` (`slide`, `notesSlide`)
  - `ouvrir(octets) → Promise<JSZip>`, `enregistrer(zip) → Promise<Uint8Array>`
  - `lireXml(zip, chemin) → Promise<Document>`, `ecrireXml(zip, chemin, doc)`, `serialiser(doc) → string`
  - `cheminRels(partie) → string`, `partieDeRels(cheminRels) → string`, `resoudreCible(partie, cible) → string`, `cibleRelative(depuis, vers) → string`
  - `lireRels(zip, partie) → Promise<Array<{ id, type, cible, externe }>>` (cible : chemin absolu dans le paquet, ou URL si externe), `ecrireRels(zip, partie, rels)`, `prochainId(rels) → 'rIdN'`
  - `declarerType(zip, { partie?, extension?, type }) → Promise<void>`
  - `nettoyer(zip) → Promise<string[]>` (parties retirées)
  - `ecrireProprietes(zip, { titre, langue, date, commit }, nbDiapos)`
  - `echapperXml(texte) → string`
  - La partie racine s'écrit `''` (relations dans `_rels/.rels`).

- [ ] **Step 1 : installer les dépendances**

```bash
cd /home/mmaudet/work/twake-academy && npm install jszip@^3.10.2 @xmldom/xmldom@^0.9.12
```

Attendu : les deux paquets apparaissent dans `dependencies` de `package.json`.

- [ ] **Step 2 : écrire le test qui échoue**

`src/lib/presentation/ooxml.test.mjs` :

```js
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
```

- [ ] **Step 3 : lancer le test, vérifier qu'il échoue**

Run : `node --test src/lib/presentation/ooxml.test.mjs`
Attendu : FAIL, `Cannot find module './ooxml.mjs'`.

- [ ] **Step 4 : écrire l'implémentation**

`src/lib/presentation/ooxml.mjs` :

```js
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
```

- [ ] **Step 5 : lancer le test, vérifier qu'il passe**

Run : `node --test src/lib/presentation/ooxml.test.mjs`
Attendu : PASS (6 tests). Si le test « sans préfixe » échoue (xmldom préfixe les éléments créés), remplacer `createElementNS(NS.ct, 'Override')` par `doc.createElement('Override')` (l'élément hérite alors de l'espace de noms par défaut à la sérialisation) et relancer.

- [ ] **Step 6 : commit**

```bash
git add package.json package-lock.json src/lib/presentation/ooxml.mjs src/lib/presentation/ooxml.test.mjs
git commit -m "Présentation : bibliothèque OOXML (relations, types de contenu, nettoyage, propriétés)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2 : repères et images

**Files:**
- Create: `src/lib/presentation/reperes.mjs`, `src/lib/presentation/images.mjs`
- Test: `src/lib/presentation/reperes.test.mjs`, `src/lib/presentation/images.test.mjs`

**Interfaces:**
- Consumes : `NS` (tâche 1).
- Produces :
  - `valeur(champs, chemin) → unknown` : `cartes.2.titre` lit `champs.cartes[1].titre` (indices à partir de 1).
  - `remplirReperes(doc, champs, source) → Array<{ forme: Element, image: { octets: Uint8Array, nom: string } }>` : remplit en place ; lève `Error` (message préfixé par `source`) pour un repère ou une image sans valeur.
  - `ecrireParagraphe(p, texte)` : tout le texte du paragraphe dans son premier run (mise en forme gardée).
  - `dimensionsImage(octets) → { largeur, hauteur, extension: 'png'|'jpg', type: 'image/png'|'image/jpeg' }`.
  - `ajuster(cadre, dim) → { x, y, cx, cy }` : l'image entière dans le cadre, proportions gardées, centrée.
- Conventions des gabarits (posées par la tâche 4) :
  - `{{chemin}}` dans le texte d'un paragraphe ; seul dans le paragraphe, il duplique le paragraphe pour chaque ligne (tableau, ou texte sur plusieurs lignes) ;
  - forme nommée `si:<chemin>` : retirée quand la valeur est absente ;
  - image nommée `{{chemin}}` (obligatoire) ou `si:<chemin>` (facultative) : remplacée par l'image de la valeur ;
  - après remplissage, les noms perdent accolades et préfixe (`{{images.1}}` → `images.1`, `si:texte` → `texte`).

- [ ] **Step 1 : écrire les tests qui échouent**

`src/lib/presentation/reperes.test.mjs` :

```js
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

test('ecrireParagraphe regroupe le texte dans le premier run', () => {
	const doc = new DOMParser().parseFromString(`<a:p xmlns:a="${NS.a}"><a:r><a:rPr sz="1200"/><a:t>Cloud</a:t></a:r><a:br/><a:r><a:t>souverain</a:t></a:r></a:p>`, 'text/xml');
	ecrireParagraphe(doc.documentElement, '{{t.pilier_1}}');
	assert.equal(serialiser(doc), `<a:p xmlns:a="${NS.a}"><a:r><a:rPr sz="1200"/><a:t>{{t.pilier_1}}</a:t></a:r></a:p>`);
});
```

`src/lib/presentation/images.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { dimensionsImage, ajuster } from './images.mjs';

const creer = (largeur, hauteur) => sharp({ create: { width: largeur, height: hauteur, channels: 3, background: '#cd143b' } });

test('PNG : dimensions lues dans l’en-tête', async () => {
	const octets = new Uint8Array(await creer(300, 100).png().toBuffer());
	assert.deepEqual(dimensionsImage(octets), { largeur: 300, hauteur: 100, extension: 'png', type: 'image/png' });
});

test('JPEG progressif avec EXIF : dimensions lues après les segments APP', async () => {
	const octets = new Uint8Array(await creer(200, 400).withMetadata({ exif: { IFD0: { Copyright: 'LINAGORA' } } }).jpeg({ progressive: true }).toBuffer());
	assert.deepEqual(dimensionsImage(octets), { largeur: 200, hauteur: 400, extension: 'jpg', type: 'image/jpeg' });
});

test('format non pris en charge', () => {
	assert.throws(() => dimensionsImage(new TextEncoder().encode('GIF89a......')), /PNG ou JPEG attendu/);
});

test('ajuster : image entière dans le cadre, centrée', () => {
	assert.deepEqual(ajuster({ x: 0, y: 0, cx: 1000, cy: 1000 }, { largeur: 200, hauteur: 100 }), { x: 0, y: 250, cx: 1000, cy: 500 });
	assert.deepEqual(ajuster({ x: 10, y: 20, cx: 1000, cy: 500 }, { largeur: 100, hauteur: 100 }), { x: 260, y: 20, cx: 500, cy: 500 });
});
```

- [ ] **Step 2 : lancer les tests, vérifier qu'ils échouent**

Run : `node --test src/lib/presentation/reperes.test.mjs src/lib/presentation/images.test.mjs`
Attendu : FAIL, modules introuvables.

- [ ] **Step 3 : écrire l'implémentation**

`src/lib/presentation/reperes.mjs` :

```js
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

/** Met tout le texte d'un paragraphe dans son premier run (les autres runs et sauts de ligne disparaissent). */
export function ecrireParagraphe(p, texte) {
	const enfants = [...p.childNodes].filter((n) => n.namespaceURI === NS.a && ['r', 'br', 'fld'].includes(n.localName));
	const premier = enfants.find((n) => n.localName === 'r');
	if (!premier) throw new Error('Paragraphe sans texte : impossible d’y poser un repère');
	for (const n of enfants) if (n !== premier) p.removeChild(n);
	definirTexte(premier.getElementsByTagNameNS(NS.a, 't')[0], texte);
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
```

`src/lib/presentation/images.mjs` :

```js
// Dimensions des images (PNG, JPEG) et ajustement dans le cadre d'une diapo.

/** Lit largeur et hauteur dans l'en-tête, sans décoder l'image. */
export function dimensionsImage(octets) {
	if (octets[0] === 0x89 && octets[1] === 0x50 && octets[2] === 0x4e && octets[3] === 0x47) {
		const v = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
		return { largeur: v.getUint32(16), hauteur: v.getUint32(20), extension: 'png', type: 'image/png' };
	}
	if (octets[0] === 0xff && octets[1] === 0xd8) {
		let i = 2;
		while (i + 9 < octets.length) {
			if (octets[i] !== 0xff) { i++; continue; }
			const marqueur = octets[i + 1];
			if (marqueur === 0xff) { i++; continue; }
			// SOF0 à SOF15, sauf DHT (C4), JPG (C8) et DAC (CC) : hauteur puis largeur.
			if (marqueur >= 0xc0 && marqueur <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marqueur)) {
				return { largeur: (octets[i + 7] << 8) | octets[i + 8], hauteur: (octets[i + 5] << 8) | octets[i + 6], extension: 'jpg', type: 'image/jpeg' };
			}
			i += 2 + ((octets[i + 2] << 8) | octets[i + 3]);
		}
	}
	throw new Error('Image non prise en charge : PNG ou JPEG attendu');
}

/** L'image entière dans le cadre (unités EMU), proportions gardées, centrée. */
export function ajuster(cadre, { largeur, hauteur }) {
	const echelle = Math.min(cadre.cx / largeur, cadre.cy / hauteur);
	const cx = Math.round(largeur * echelle);
	const cy = Math.round(hauteur * echelle);
	return { x: cadre.x + Math.round((cadre.cx - cx) / 2), y: cadre.y + Math.round((cadre.cy - cy) / 2), cx, cy };
}
```

- [ ] **Step 4 : lancer les tests, vérifier qu'ils passent**

Run : `node --test src/lib/presentation/reperes.test.mjs src/lib/presentation/images.test.mjs`
Attendu : PASS (8 + 4 tests).

- [ ] **Step 5 : commit**

```bash
git add src/lib/presentation/reperes.mjs src/lib/presentation/reperes.test.mjs src/lib/presentation/images.mjs src/lib/presentation/images.test.mjs
git commit -m "Présentation : remplissage des repères et ajustement des images

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3 : schéma des diapos et barrières du build public

**Files:**
- Create: `src/lib/presentation/schema.mjs`, `src/lib/presentation/audience.mjs`
- Modify: `src/content.config.ts` (champ `diapos`), `src/plugins/audience-loader.mjs` (retrait hors interne), `scripts/check-leaks.mjs` (aucun `.pptx`)
- Test: `src/lib/presentation/schema.test.mjs`, `src/lib/presentation/audience.test.mjs`

**Interfaces:**
- Consumes : `isVisible(audience, build)` de `src/config/audiences.mjs`.
- Produces :
  - `LIMITES` (longueurs maximales), `diapoSchema`, `diaposSchema` (tableau, identifiants uniques).
  - `sansDiaposHorsInterne(data, build) → data` : sans `diapos` si le build ne publie pas l'audience `interne` ; même objet sinon.
- Champs par gabarit (frontmatter `diapos:`) :
  - `couverture` : `id`, `surtitre`, `titre`, `accent`, `texte`, `notes?` ;
  - `module` : `id`, `titre`, `sous_titre`, `texte` **ou** `points` (1 à 5), `images` (2, `./x.png|jpg`), `legendes` (2), `cartes` (3 ou 4 : `icone`, `titre`, `texte`), `encart?` (`titre`, `valeur`, `texte`, seulement avec 4 cartes), `notes?` ;
  - `fixe` : `id`, `fichier` (`./x.pptx`), `notes?`.

- [ ] **Step 1 : écrire les tests qui échouent**

`src/lib/presentation/schema.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diaposSchema, LIMITES } from './schema.mjs';

const carte = (n) => ({ icone: 'eclair', titre: `Carte ${n}`, texte: `Texte ${n}` });
const module3 = {
	id: 'mail', gabarit: 'module', titre: 'L’email à l’ère du cloud et de l’IA', sous_titre: 'Twake Mail',
	texte: 'Ligne 1\nLigne 2', images: ['./diapo-mobile.png', './diapo-web.png'], legendes: ['Application mobile', 'Client web'],
	cartes: [1, 2, 3].map(carte), notes: 'Notes',
};
const valide = (diapos) => diaposSchema.safeParse(diapos).success;
const message = (diapos) => diaposSchema.safeParse(diapos).error?.issues.map((i) => i.message).join(' | ') ?? '';

test('diapos valides : module, couverture, fixe', () => {
	assert.ok(valide([module3]));
	assert.ok(valide([{ ...module3, texte: undefined, points: ['A', 'B'], cartes: [1, 2, 3, 4].map(carte), encart: { titre: 'B2C', valeur: '60 000+', texte: 'utilisateurs' } }]));
	assert.ok(valide([{ id: 'couverture', gabarit: 'couverture', surtitre: 'PRÉSENTATION', titre: 'La suite collaborative', accent: 'souveraine', texte: 'Messagerie…' }]));
	assert.ok(valide([{ id: 'schema', gabarit: 'fixe', fichier: './schema.pptx' }]));
});

test('module : texte ou points, un seul des deux', () => {
	assert.match(message([{ ...module3, points: ['A'] }]), /un seul des deux/);
	assert.match(message([{ ...module3, texte: undefined }]), /un seul des deux/);
});

test('longueurs maximales', () => {
	assert.ok(!valide([{ ...module3, titre: 'x'.repeat(LIMITES.titre + 1) }]));
	assert.ok(!valide([{ ...module3, cartes: [{ ...carte(1), texte: 'x'.repeat(LIMITES.carte_texte + 1) }, carte(2), carte(3)] }]));
});

test('nombre de cartes et encart', () => {
	assert.ok(!valide([{ ...module3, cartes: [1, 2, 3, 4, 5].map(carte) }]));
	assert.ok(!valide([{ ...module3, cartes: [1, 2].map(carte) }]));
	assert.match(message([{ ...module3, encart: { titre: 'B2C', valeur: '60 000+', texte: 'utilisateurs' } }]), /encart/);
});

test('gabarit inconnu, chemins invalides, identifiants en double', () => {
	assert.ok(!valide([{ ...module3, gabarit: 'cartes' }]));
	assert.ok(!valide([{ ...module3, images: ['../ailleurs.png', './web.png'] }]));
	assert.ok(!valide([{ id: 'schema', gabarit: 'fixe', fichier: './schema.key' }]));
	assert.match(message([module3, module3]), /en double : mail/);
});

test('champ inconnu refusé (faute de frappe)', () => {
	assert.ok(!valide([{ ...module3, sous_tittre: 'x' }]));
});
```

`src/lib/presentation/audience.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sansDiaposHorsInterne } from './audience.mjs';

test('les diapos ne sortent que dans le build interne', () => {
	const data = { title: 'Mail', diapos: [{ id: 'mail' }] };
	assert.deepEqual(sansDiaposHorsInterne(data, 'public'), { title: 'Mail' });
	assert.equal(sansDiaposHorsInterne(data, 'interne'), data);
	const sans = { title: 'Drive' };
	assert.equal(sansDiaposHorsInterne(sans, 'public'), sans);
});
```

- [ ] **Step 2 : lancer les tests, vérifier qu'ils échouent**

Run : `node --test src/lib/presentation/schema.test.mjs src/lib/presentation/audience.test.mjs`
Attendu : FAIL, modules introuvables.

- [ ] **Step 3 : écrire l'implémentation**

`src/lib/presentation/schema.mjs` :

```js
// Champ `diapos:` du frontmatter : diapos de la présentation générée portées par une page.
// Longueurs maximales : un .pptx ne mesure pas son texte, un texte trop long déborderait sans prévenir.
import { z } from 'astro/zod';

export const LIMITES = {
	titre: 70, accent: 40, surtitre: 60, sous_titre: 120, couverture_texte: 180, texte: 450, point: 140,
	legende: 40, carte_titre: 40, carte_texte: 150, encart_titre: 20, encart_valeur: 20, encart_texte: 30, notes: 3000,
};

const texte = (max) => z.string().trim().min(1).max(max);
const id = z.string().regex(/^[a-z0-9-]+$/, 'identifiant : minuscules, chiffres et tirets');
const image = z.string().regex(/^\.\/[^/]+\.(png|jpe?g)$/, 'image à côté de la page : ./nom.png ou ./nom.jpg');
const notes = texte(LIMITES.notes).optional();
const carte = z.strictObject({ icone: id, titre: texte(LIMITES.carte_titre), texte: texte(LIMITES.carte_texte) });

const couverture = z.strictObject({
	id, gabarit: z.literal('couverture'), surtitre: texte(LIMITES.surtitre), titre: texte(LIMITES.titre),
	accent: texte(LIMITES.accent), texte: texte(LIMITES.couverture_texte), notes,
});

const module = z
	.strictObject({
		id, gabarit: z.literal('module'), titre: texte(LIMITES.titre), sous_titre: texte(LIMITES.sous_titre),
		texte: texte(LIMITES.texte).optional(), points: z.array(texte(LIMITES.point)).min(1).max(5).optional(),
		images: z.tuple([image, image]), legendes: z.tuple([texte(LIMITES.legende), texte(LIMITES.legende)]),
		cartes: z.array(carte).min(3).max(4),
		encart: z.strictObject({ titre: texte(LIMITES.encart_titre), valeur: texte(LIMITES.encart_valeur), texte: texte(LIMITES.encart_texte) }).optional(),
		notes,
	})
	.refine((d) => !d.texte !== !d.points, { message: 'module : renseigner texte ou points, un seul des deux', path: ['texte'] })
	.refine((d) => !d.encart || d.cartes.length === 4, { message: 'module : l’encart n’existe qu’avec 4 cartes', path: ['encart'] });

const fixe = z.strictObject({ id, gabarit: z.literal('fixe'), fichier: z.string().regex(/^\.\/[^/]+\.pptx$/, 'diapo fixe : ./nom.pptx'), notes });

export const diapoSchema = z.discriminatedUnion('gabarit', [couverture, module, fixe]);

export const diaposSchema = z.array(diapoSchema).superRefine((liste, ctx) => {
	const vus = new Set();
	liste.forEach((d, i) => {
		if (vus.has(d.id)) ctx.addIssue({ code: 'custom', message: `identifiant de diapo en double : ${d.id}`, path: [i, 'id'] });
		vus.add(d.id);
	});
});
```

`src/lib/presentation/audience.mjs` :

```js
// Les diapos ne servent qu'à la présentation, générée depuis le build interne.
import { isVisible } from '../../config/audiences.mjs';

export function sansDiaposHorsInterne(data, build) {
	if (!data?.diapos || isVisible('interne', build)) return data;
	const { diapos, ...reste } = data;
	return reste;
}
```

Dans `src/content.config.ts`, ajouter l'import et le champ :

```ts
import { diaposSchema } from './lib/presentation/schema.mjs';
```

```ts
				videos: z.array(video(image)).optional(),
				// Diapos de la présentation générée (docs/superpowers/specs/2026-11-21-presentation-generee-design.md).
				diapos: diaposSchema.optional(),
```

Dans `src/plugins/audience-loader.mjs`, importer le helper et l'appliquer dans le `set` du proxy :

```js
import { sansDiaposHorsInterne } from '../lib/presentation/audience.mjs';
```

```js
						return (entry) => {
							if (visible(entry.data)) return target.set({ ...entry, data: sansDiaposHorsInterne(entry.data, build) });
```

Dans `scripts/check-leaks.mjs`, après la boucle « Page cachée construite », ajouter :

```js
// Fichiers PowerPoint (gabarit, diapos fixes, présentations) : seulement dans le build interne.
if (!isVisible('interne', build)) {
	for (const file of files.filter((path) => path.endsWith('.pptx'))) {
		problems.push(`Fichier PowerPoint dans le build ${build} : ${relative('.', file)}`);
	}
}
```

- [ ] **Step 4 : lancer les tests, vérifier qu'ils passent**

Run : `node --test src/lib/presentation/schema.test.mjs src/lib/presentation/audience.test.mjs && npx astro check`
Attendu : PASS (6 + 1 tests) ; `astro check` sans erreur. Si zod refuse un objet raffiné dans `discriminatedUnion`, remplacer `z.discriminatedUnion('gabarit', […])` par `z.union([couverture, module, fixe])` et relancer.

- [ ] **Step 5 : commit**

```bash
git add src/lib/presentation/schema.mjs src/lib/presentation/schema.test.mjs src/lib/presentation/audience.mjs src/lib/presentation/audience.test.mjs src/content.config.ts src/plugins/audience-loader.mjs scripts/check-leaks.mjs
git commit -m "Présentation : champ diapos: dans le frontmatter, retiré hors build interne ; aucun .pptx en public

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4 : gabarit, diapos fixes et ressources tirés de la V7

**Files:**
- Create: `presentation/outils/correspondance-v7.mjs`, `presentation/outils/construire-gabarits.mjs`, `presentation/textes.yml`
- Generated (commités) : `presentation/gabarits.pptx`, `presentation/logos/{mail,drive,twake-ai}.png`, `presentation/icones/{feuille,eclair,jauge,synchro,equipe,ecrans}.png`, `presentation/photos/workplace.png`, `src/content/docs/{fr,en}/technologie/twake-iam/schema.pptx`, `src/content/docs/{fr,en}/modules/mail/diapo-{mobile,web}.png`, `src/content/docs/fr/modules/drive/diapo-{mobile,web}.png`
- Modify: `scripts/check-images.mjs` (dossier `presentation` contrôlé)

**Interfaces:**
- Consumes : tâche 1 (`NS`, `TYPES_REL`, `ouvrir`, `enregistrer`, `lireXml`, `ecrireXml`, `serialiser`, `lireRels`, `ecrireRels`, `nettoyer`, `ecrireProprietes`), tâche 2 (`ecrireParagraphe`).
- Produces : `presentation/gabarits.pptx` dont les diapos portent un nom (`<p:cSld name="…">`) : `couverture`, `intercalaire`, `module-3`, `module-4`, avec les repères ci-dessous. Diapos fixes : une diapo, `{{page}}` dans le numéro de page.

| Gabarit (diapo V7) | Repères | Formes nommées |
|---|---|---|
| `couverture` (1) | `t.devise`, `surtitre`, `titre`, `accent`, `texte`, `t.pilier_1` à `t.pilier_4` | — |
| `intercalaire` (16) | `t.devise`, `numero`, `titre`, `sous_titre` | `si:photo` |
| `module-3` (22) | `titre`, `sous_titre`, `page`, `texte`, `points`, `legendes.1/2`, `cartes.1-3.titre/texte` | `si:texte`, `si:points`, `{{logo}}`, `{{images.1/2}}`, `{{cartes.1-3.icone}}` |
| `module-4` (27) | idem avec `cartes.1-4`, plus `encart.titre`, `encart.valeur`, `encart.texte` | idem, plus `si:encart` (3 formes) |

- [ ] **Step 1 : écrire la correspondance**

`presentation/outils/correspondance-v7.mjs` :

```js
// Correspondance entre la présentation V7 (Twake.ai - presentation generale FULL - FR/EN V7.pptx) et les gabarits.
// Les formes se désignent par leur nom, unique dans chaque diapo (les identifiants diffèrent entre FR et EN).

export const GABARITS = [
	{
		diapo: 1,
		nom: 'couverture',
		reperes: {
			'TextBox 3': '{{t.devise}}',
			'TextBox 4': '{{surtitre}}',
			'TextBox 5': ['{{titre}}', '{{accent}}'],
			'TextBox 6': '{{texte}}',
			'TextBox 10': '{{t.pilier_1}}',
			'TextBox 13': '{{t.pilier_2}}',
			'TextBox 17': '{{t.pilier_3}}',
			'TextBox 21': '{{t.pilier_4}}',
		},
	},
	{
		diapo: 16,
		nom: 'intercalaire',
		reperes: { 'TextBox 4': '{{t.devise}}', 'TextBox 5': '{{numero}}', 'TextBox 7': '{{titre}}', 'TextBox 8': '{{sous_titre}}' },
		noms: { 'Picture 2': 'si:photo' },
	},
	{
		diapo: 22,
		nom: 'module-3',
		// La liste à puces de Drive, à la place du texte de Mail, pour les pages qui renseignent `points`.
		importer: [{ depuis: 27, forme: 'TextBox 6', nom: 'si:points', place: 'TextBox 6' }],
		reperes: {
			Titre: '{{titre}}',
			'Sous-titre': '{{sous_titre}}',
			'TextBox 5': '{{page}}',
			'TextBox 6': '{{texte}}',
			'si:points': '{{points}}',
			'TextBox 12': '{{legendes.1}}',
			'TextBox 13': '{{legendes.2}}',
			'TextBox 17': '{{cartes.1.titre}}',
			'TextBox 18': '{{cartes.1.texte}}',
			'TextBox 22': '{{cartes.2.titre}}',
			'TextBox 23': '{{cartes.2.texte}}',
			'TextBox 27': '{{cartes.3.titre}}',
			'TextBox 28': '{{cartes.3.texte}}',
		},
		noms: {
			'TextBox 6': 'si:texte',
			'Logo Twake Mail': '{{logo}}',
			'Picture 10': '{{images.1}}',
			'Picture 11': '{{images.2}}',
			'Picture 21': '{{cartes.1.icone}}',
			'Picture 16': '{{cartes.2.icone}}',
			'Picture 26': '{{cartes.3.icone}}',
		},
		supprimer: ['Picture 7', 'Picture 8'], // logos Apache James, propres à la page Mail
	},
	{
		diapo: 27,
		nom: 'module-4',
		// Le texte de Mail, à la place de la liste à puces de Drive, pour les pages qui renseignent `texte`.
		importer: [{ depuis: 22, forme: 'TextBox 6', nom: 'si:texte', place: 'TextBox 6' }],
		reperes: {
			Titre: '{{titre}}',
			'Sous-titre': '{{sous_titre}}',
			'TextBox 5': '{{page}}',
			'TextBox 6': '{{points}}',
			'si:texte': '{{texte}}',
			'TextBox 8': '{{encart.titre}}',
			'TextBox 9': ['{{encart.valeur}}', '{{encart.texte}}'],
			'TextBox 16': '{{legendes.1}}',
			'TextBox 17': '{{legendes.2}}',
			'TextBox 21': '{{cartes.1.titre}}',
			'TextBox 22': '{{cartes.1.texte}}',
			'TextBox 26': '{{cartes.2.titre}}',
			'TextBox 27': '{{cartes.2.texte}}',
			'TextBox 31': '{{cartes.3.titre}}',
			'TextBox 32': '{{cartes.3.texte}}',
			'TextBox 36': '{{cartes.4.titre}}',
			'TextBox 37': '{{cartes.4.texte}}',
		},
		noms: {
			'TextBox 6': 'si:points',
			'Rounded Rectangle 7': 'si:encart',
			'TextBox 8': 'si:encart',
			'TextBox 9': 'si:encart',
			'Logo Twake Drive': '{{logo}}',
			'Picture 14': '{{images.1}}',
			'Picture 15': '{{images.2}}',
			'Picture 20': '{{cartes.1.icone}}',
			'Picture 25': '{{cartes.2.icone}}',
			'Picture 30': '{{cartes.3.icone}}',
			'Picture 35': '{{cartes.4.icone}}',
		},
		// Pastilles et logos des systèmes de la carte « Multiplateforme », propres à la page Drive.
		supprimer: ['Rectangle 38', 'Rectangle 39', 'Rectangle 40', 'Rectangle 41', 'Picture 42', 'Picture 43', 'Picture 44', 'Picture 45', 'Picture 46'],
	},
];

export const FIXES = [
	{
		diapo: 53,
		reperes: { 'TextBox 5': '{{page}}' },
		sortie: {
			fr: 'src/content/docs/fr/technologie/twake-iam/schema.pptx',
			en: 'src/content/docs/en/technologie/twake-iam/schema.pptx',
		},
	},
];

export const IMAGES = [
	{ diapo: 22, forme: 'Picture 21', sortie: 'presentation/icones/feuille.png' },
	{ diapo: 22, forme: 'Picture 16', sortie: 'presentation/icones/eclair.png' },
	{ diapo: 22, forme: 'Picture 26', sortie: 'presentation/icones/jauge.png' },
	{ diapo: 27, forme: 'Picture 20', sortie: 'presentation/icones/synchro.png' },
	{ diapo: 27, forme: 'Picture 30', sortie: 'presentation/icones/equipe.png' },
	{ diapo: 27, forme: 'Picture 35', sortie: 'presentation/icones/ecrans.png' },
	{ diapo: 22, forme: 'Logo Twake Mail', sortie: 'presentation/logos/mail.png' },
	{ diapo: 27, forme: 'Logo Twake Drive', sortie: 'presentation/logos/drive.png' },
	{ diapo: 53, forme: 'Logo Twake Ai', sortie: 'presentation/logos/twake-ai.png' },
	{ diapo: 16, forme: 'Picture 2', sortie: 'presentation/photos/workplace.png' },
	{ diapo: 22, forme: 'Picture 10', sortie: 'src/content/docs/fr/modules/mail/diapo-mobile.png' },
	{ diapo: 22, forme: 'Picture 11', sortie: 'src/content/docs/fr/modules/mail/diapo-web.png' },
	{ diapo: 22, forme: 'Picture 10', langue: 'en', sortie: 'src/content/docs/en/modules/mail/diapo-mobile.png' },
	{ diapo: 22, forme: 'Picture 11', langue: 'en', sortie: 'src/content/docs/en/modules/mail/diapo-web.png' },
	{ diapo: 27, forme: 'Picture 14', sortie: 'src/content/docs/fr/modules/drive/diapo-mobile.png' },
	{ diapo: 27, forme: 'Picture 15', sortie: 'src/content/docs/fr/modules/drive/diapo-web.png' },
];
```

- [ ] **Step 2 : écrire les textes fixes par langue**

`presentation/textes.yml` (tirés des diapos 1 FR et EN de la V7) :

```yaml
# Textes fixes des gabarits (repères {{t.…}}), par langue.
fr:
  titre_document: Twake.ai – présentation générale
  devise: Souveraineté numérique. Logiciels libres. Impacts durables.
  pilier_1: "Cloud\nsouverain"
  pilier_2: "Collaboration\nouverte"
  pilier_3: "Identité\net sécurité"
  pilier_4: "Open source\net innovation"
en:
  titre_document: Twake.ai – general presentation
  devise: Digital sovereignty. Open source software. Lasting impact.
  pilier_1: "Sovereign\ncloud"
  pilier_2: "Open\ncollaboration"
  pilier_3: "Identity\nand security"
  pilier_4: "Open source\nand innovation"
```

- [ ] **Step 3 : écrire le script de construction**

`presentation/outils/construire-gabarits.mjs` :

```js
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
```

- [ ] **Step 4 : lancer la construction**

```bash
cd /home/mmaudet/work/twake-academy && set -o pipefail && node presentation/outils/construire-gabarits.mjs \
  --fr "temp/Twake.ai - presentation generale FULL - FR V7.pptx" \
  --en "temp/Twake.ai - general presentation FULL - EN V7.pptx"
```

Attendu : 19 lignes « Écrit : … » (le gabarit, 2 diapos fixes, 16 images), une par sortie de `correspondance-v7.mjs`. Si une forme est introuvable dans la V7 anglaise (« 0 forme(s) nommée(s) »), lister ses noms :

```bash
node -e "
import('./src/lib/presentation/ooxml.mjs').then(async (o) => {
  const zip = await o.ouvrir(await (await import('node:fs/promises')).readFile(process.argv[1]));
  const x = await zip.file('ppt/slides/slide' + process.argv[2] + '.xml').async('string');
  console.log([...x.matchAll(/cNvPr id=\"\d+\" name=\"([^\"]*)\"/g)].map((m) => m[1]).join(' | '));
});" "temp/Twake.ai - general presentation FULL - EN V7.pptx" 22
```

et corriger le nom dans `correspondance-v7.mjs` (entrée `langue: 'en'`).

- [ ] **Step 5 : vérifier le gabarit (noms, repères, rendu)**

```bash
cd /home/mmaudet/work/twake-academy && node -e "
import('./src/lib/presentation/ooxml.mjs').then(async (o) => {
  const zip = await o.ouvrir(await (await import('node:fs/promises')).readFile('presentation/gabarits.pptx'));
  for (const f of Object.keys(zip.files).filter((c) => /^ppt\/slides\/[^/]+\.xml$/.test(c)).sort()) {
    const x = await zip.file(f).async('string');
    console.log(f, '|', /cSld name=\"([^\"]*)\"/.exec(x)?.[1], '|', [...new Set(x.match(/\{\{[a-z0-9_.]+\}\}|si:[a-z0-9_.]+/g))].join(' '));
  }
});"
```

Attendu : quatre diapos nommées `couverture`, `intercalaire`, `module-3`, `module-4`, avec les repères du tableau de la tâche (par exemple `module-4` : `{{titre}} {{sous_titre}} {{page}} … si:encart … {{cartes.4.icone}}`).

Rendu, pour un contrôle à l'œil (repères visibles à la place des textes, mise en forme de la V7 conservée, aucune forme orpheline) :

```bash
S=/tmp/claude-1000/-home-mmaudet-work-twake-academy/apercu-gabarit && mkdir -p "$S" && \
soffice --headless --convert-to pdf --outdir "$S" presentation/gabarits.pptx >/dev/null && \
pdftoppm -r 60 -png "$S/gabarits.pdf" "$S/g" && montage "$S"/g-*.png -tile 2x2 -geometry +4+4 "$S/planche.png"
```

Lire `$S/planche.png` (outil Read) et vérifier les quatre diapos.

- [ ] **Step 6 : contrôler les images dans le dossier presentation**

Dans `scripts/check-images.mjs`, élargir les dossiers par défaut :

```js
	const found = await scanImages(dirs.length ? dirs : ['src/content/docs', 'src/assets', 'presentation']);
```

Run : `npm run check:images`
Attendu : `check:images OK`.

- [ ] **Step 7 : commit**

```bash
git add presentation/ scripts/check-images.mjs src/content/docs/fr/technologie/twake-iam/schema.pptx src/content/docs/en/technologie/twake-iam/schema.pptx src/content/docs/fr/modules/mail/diapo-*.png src/content/docs/en/modules/mail/diapo-*.png src/content/docs/fr/modules/drive/diapo-*.png
git commit -m "Présentation : gabarit, diapo fixe Twake IAM et ressources tirés de la V7

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5 : générateur et vérificateur

**Files:**
- Create: `src/lib/presentation/generer.mjs`, `src/lib/presentation/verifier.mjs`
- Test: `src/lib/presentation/generer.test.mjs`

**Interfaces:**
- Consumes : tâches 1, 2 et les fichiers de la tâche 4.
- Produces :
  - `genererPresentation({ gabarits: Uint8Array, diapos: DiapoChargee[], textes: Record<string,string>, meta: { titre, langue, date: Date, commit } }) → Promise<Uint8Array>`
  - `DiapoChargee = { source: string, gabarit: 'couverture'|'intercalaire'|'module'|'fixe', champs: object, fixe?: Uint8Array }` : images dans `champs` sous forme `{ octets, nom }` (`images[]`, `logo`, `photo`, `cartes[].icone`).
  - `nomModele(diapo) → string` (`module-3`, `module-4`, sinon le gabarit).
  - `verifierPptx(octets) → Promise<{ diapos: Array<{ partie, texte, notes }>, problemes: string[] }>`.
- Champs calculés par le générateur : `t` (textes fixes), `page` (numéro de la diapo, à partir de 1).

- [ ] **Step 1 : écrire le test qui échoue**

`src/lib/presentation/generer.test.mjs` :

```js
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
	const images = [await img('src/content/docs/fr/modules/mail/diapo-mobile.png'), await img('src/content/docs/fr/modules/mail/diapo-web.png')];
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
```

- [ ] **Step 2 : lancer le test, vérifier qu'il échoue**

Run : `node --test src/lib/presentation/generer.test.mjs`
Attendu : FAIL, modules introuvables.

- [ ] **Step 3 : écrire le vérificateur**

`src/lib/presentation/verifier.mjs` :

```js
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
	const pres = await lireXml(zip, 'ppt/presentation.xml');
	const presRels = await lireRels(zip, 'ppt/presentation.xml');
	const diapos = [];
	for (const s of [...pres.getElementsByTagNameNS(NS.p, 'sldId')]) {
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
```

- [ ] **Step 4 : écrire le générateur**

`src/lib/presentation/generer.mjs` :

```js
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
	return finaliser(ctx, doc, rels, n, champs.notes);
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
	return finaliser(ctx, doc, rels, n, champs.notes ?? notes);
}

async function finaliser(ctx, doc, rels, n, notes) {
	const partie = `ppt/slides/diapo${n}.xml`;
	await ajouterNotes(ctx, partie, rels, notes, n);
	ecrireXml(ctx.zip, partie, doc);
	const xml = serialiser(doc);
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
```

- [ ] **Step 5 : lancer les tests, vérifier qu'ils passent**

Run : `node --test src/lib/presentation/generer.test.mjs`
Attendu : PASS (6 tests).

- [ ] **Step 6 : commit**

```bash
git add src/lib/presentation/generer.mjs src/lib/presentation/verifier.mjs src/lib/presentation/generer.test.mjs
git commit -m "Présentation : générateur .pptx (gabarits, images, notes, diapos fixes) et vérificateur

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6 : résolution du plan et chargement des ressources

**Files:**
- Create: `src/lib/presentation/manifeste.mjs`, `src/lib/presentation/ressources.mjs`
- Test: `src/lib/presentation/manifeste.test.mjs`, `src/lib/presentation/ressources.test.mjs`

**Interfaces:**
- Consumes : rien des tâches précédentes (données pures) ; `z` de `astro/zod`.
- Produces :
  - `planSchema` ; `resoudrePlan({ plan, pages, langue, parties? }) → { diapos: DiapoPlan[], replis: string[] }`
  - `pages : Map<string, { diapos: object[], module?: string, dossier: string }>`, clés `fr/modules/mail`, `en/index`… ; `dossier` relatif à la racine du dépôt (`src/content/docs/fr/modules/mail`).
  - `DiapoPlan = { source, gabarit, champs, fichier? }` : chemins relatifs à la racine du dépôt (`images`, `logo` = `presentation/logos/<module|twake-ai>.png`, `photo`, `cartes[].icone` = `presentation/icones/<nom>.png`, `fichier`).
  - `replis` : chemins de pages (`modules/drive`) dont une diapo a été reprise en français.
  - `chargerRessources(diapos, lire) → Promise<DiapoChargee[]>` (`lire(chemin) → Promise<Uint8Array>`), au format attendu par `genererPresentation` (tâche 5).

- [ ] **Step 1 : écrire les tests qui échouent**

`src/lib/presentation/manifeste.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resoudrePlan } from './manifeste.mjs';

const module = (id, langue) => ({
	id, gabarit: 'module', titre: `Titre ${langue}`, sous_titre: 'S', texte: 'T', images: ['./diapo-mobile.png', './diapo-web.png'],
	legendes: ['M', 'W'], cartes: [{ icone: 'eclair', titre: 'C', texte: 'X' }],
});
const pages = new Map([
	['fr/index', { dossier: 'src/content/docs/fr', diapos: [{ id: 'couverture', gabarit: 'couverture', surtitre: 'S', titre: 'T', accent: 'A', texte: 'X' }] }],
	['en/index', { dossier: 'src/content/docs/en', diapos: [{ id: 'couverture', gabarit: 'couverture', surtitre: 'S', titre: 'The', accent: 'A', texte: 'X' }] }],
	['fr/modules/mail', { dossier: 'src/content/docs/fr/modules/mail', module: 'mail', diapos: [module('mail', 'fr')] }],
	['en/modules/mail', { dossier: 'src/content/docs/en/modules/mail', module: 'mail', diapos: [module('mail', 'en')] }],
	['fr/modules/drive', { dossier: 'src/content/docs/fr/modules/drive', module: 'drive', diapos: [module('drive', 'fr')] }],
	['fr/technologie/twake-iam', { dossier: 'src/content/docs/fr/technologie/twake-iam', diapos: [{ id: 'schema', gabarit: 'fixe', fichier: './schema.pptx' }] }],
	['en/technologie/twake-iam', { dossier: 'src/content/docs/en/technologie/twake-iam', diapos: [] }],
]);
const plan = {
	couverture: 'index#couverture',
	parties: [
		{ id: 'workplace', titre: { fr: 'Twake Workplace', en: 'Twake Workplace' }, sous_titre: { fr: 'La suite', en: 'The suite' }, photo: 'presentation/photos/workplace.png', diapos: ['modules/mail#mail', 'modules/drive#drive'] },
		{ id: 'architecture', titre: { fr: 'Architecture', en: 'Architecture' }, sous_titre: { fr: 'Modularité', en: 'Modularity' }, diapos: ['technologie/twake-iam#schema'] },
	],
};

test('ordre complet : couverture, intercalaires numérotés, diapos des pages', () => {
	const { diapos, replis } = resoudrePlan({ plan, pages, langue: 'fr' });
	assert.deepEqual(diapos.map((d) => d.source), ['fr/index#couverture', 'plan.yml#workplace', 'fr/modules/mail#mail', 'fr/modules/drive#drive', 'plan.yml#architecture', 'fr/technologie/twake-iam#schema']);
	assert.deepEqual(diapos.filter((d) => d.gabarit === 'intercalaire').map((d) => d.champs.numero), ['01', '02']);
	assert.deepEqual(replis, []);
});

test('chemins résolus depuis la racine du dépôt', () => {
	const { diapos } = resoudrePlan({ plan, pages, langue: 'fr' });
	const mail = diapos[2];
	assert.deepEqual(mail.champs.images, ['src/content/docs/fr/modules/mail/diapo-mobile.png', 'src/content/docs/fr/modules/mail/diapo-web.png']);
	assert.equal(mail.champs.cartes[0].icone, 'presentation/icones/eclair.png');
	assert.equal(mail.champs.logo, 'presentation/logos/mail.png');
	assert.equal(mail.champs.id, undefined);
	assert.equal(diapos[0].champs.logo, 'presentation/logos/twake-ai.png');
	assert.equal(diapos[1].champs.photo, 'presentation/photos/workplace.png');
	assert.equal(diapos[4].champs.photo, undefined);
	assert.equal(diapos[5].fichier, 'src/content/docs/fr/technologie/twake-iam/schema.pptx');
	assert.equal(pages.get('fr/modules/mail').diapos[0].images[0], './diapo-mobile.png'); // pages non modifiées
});

test('anglais : page absente ou sans la diapo → diapo française, signalée', () => {
	const { diapos, replis } = resoudrePlan({ plan, pages, langue: 'en' });
	assert.equal(diapos[2].source, 'en/modules/mail#mail');
	assert.equal(diapos[3].source, 'fr/modules/drive#drive');
	assert.equal(diapos[5].source, 'fr/technologie/twake-iam#schema');
	assert.deepEqual(replis, ['modules/drive', 'technologie/twake-iam']);
	assert.equal(diapos[1].champs.sous_titre, 'The suite');
});

test('sélection de parties : numérotation depuis 01, partie inconnue refusée', () => {
	const { diapos } = resoudrePlan({ plan, pages, langue: 'fr', parties: ['architecture'] });
	assert.deepEqual(diapos.map((d) => d.source), ['fr/index#couverture', 'plan.yml#architecture', 'fr/technologie/twake-iam#schema']);
	assert.equal(diapos[1].champs.numero, '01');
	assert.throws(() => resoudrePlan({ plan, pages, langue: 'fr', parties: ['jmap'] }), /partie inconnue : jmap/);
});

test('références introuvables ou mal formées', () => {
	const avecChat = { ...plan, parties: [{ ...plan.parties[0], diapos: ['modules/chat#chat'] }] };
	assert.throws(() => resoudrePlan({ plan: avecChat, pages, langue: 'fr' }), /introuvable : modules\/chat#chat/);
	const malFormee = { ...plan, parties: [{ ...plan.parties[0], diapos: ['modules/mail'] }] };
	assert.throws(() => resoudrePlan({ plan: malFormee, pages, langue: 'fr' }), /chemin\/de\/page#id/);
});
```

`src/lib/presentation/ressources.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerRessources } from './ressources.mjs';

const lire = async (chemin) => {
	if (chemin.includes('absent')) throw new Error('ENOENT');
	return new TextEncoder().encode(chemin);
};
const texte = (o) => new TextDecoder().decode(o.octets);

test('remplace chemins par octets et nom de fichier', async () => {
	const [m, f] = await chargerRessources(
		[
			{ source: 'p#m', gabarit: 'module', champs: { images: ['a/x.png', 'a/y.png'], logo: 'l/mail.png', cartes: [{ icone: 'i/eclair.png', titre: 'T', texte: 'X' }] } },
			{ source: 'p#f', gabarit: 'fixe', champs: {}, fichier: 'f/schema.pptx' },
		],
		lire
	);
	assert.deepEqual(m.champs.images.map(texte), ['a/x.png', 'a/y.png']);
	assert.equal(m.champs.images[0].nom, 'x.png');
	assert.equal(texte(m.champs.logo), 'l/mail.png');
	assert.equal(texte(m.champs.cartes[0].icone), 'i/eclair.png');
	assert.equal(m.champs.cartes[0].titre, 'T');
	assert.equal(new TextDecoder().decode(f.fixe), 'f/schema.pptx');
});

test('fichier introuvable : erreur avec la diapo et le chemin', async () => {
	await assert.rejects(chargerRessources([{ source: 'fr/modules/mail#mail', gabarit: 'module', champs: { logo: 'presentation/logos/absent.png' } }], lire), /fr\/modules\/mail#mail : fichier introuvable « presentation\/logos\/absent\.png »/);
});
```

- [ ] **Step 2 : lancer les tests, vérifier qu'ils échouent**

Run : `node --test src/lib/presentation/manifeste.test.mjs src/lib/presentation/ressources.test.mjs`
Attendu : FAIL, modules introuvables.

- [ ] **Step 3 : écrire l'implémentation**

`src/lib/presentation/manifeste.mjs` :

```js
// Plan de la présentation (presentation/plan.yml) + pages → liste ordonnée des diapos d'une langue.
import { z } from 'astro/zod';

const ref = z.string().regex(/^[a-z0-9/_-]+#[a-z0-9-]+$/, 'référence attendue : chemin/de/page#id');
const localise = z.strictObject({ fr: z.string().min(1), en: z.string().min(1) });

export const planSchema = z.strictObject({
	couverture: ref.optional(),
	parties: z
		.array(
			z.strictObject({
				id: z.string().regex(/^[a-z0-9-]+$/),
				titre: localise,
				sous_titre: localise,
				photo: z.string().regex(/^presentation\/photos\/[a-z0-9-]+\.(png|jpe?g)$/).optional(),
				diapos: z.array(ref).min(1),
			})
		)
		.min(1),
});

export function resoudrePlan({ plan, pages, langue, parties }) {
	const p = planSchema.parse(plan);
	const replis = new Set();

	const diapoDe = (cle, id) => pages.get(cle)?.diapos?.find((d) => d.id === id);
	const trouver = (reference) => {
		const [chemin, id] = reference.split('#');
		let langueSource = langue;
		let d = diapoDe(`${langue}/${chemin}`, id);
		if (!d && langue !== 'fr') {
			langueSource = 'fr';
			d = diapoDe(`fr/${chemin}`, id);
			if (d) replis.add(chemin);
		}
		if (!d) throw new Error(`plan.yml : diapo introuvable : ${reference}`);
		return versDiapo(d, pages.get(`${langueSource}/${chemin}`), `${langueSource}/${chemin}#${id}`);
	};

	const versDiapo = (d, page, source) => {
		const depuisPage = (c) => `${page.dossier}/${c.replace(/^\.\//, '')}`;
		const { id, gabarit, fichier, ...champs } = d;
		if (gabarit === 'fixe') return { source, gabarit, champs, fichier: depuisPage(fichier) };
		if (champs.images) champs.images = champs.images.map(depuisPage);
		if (champs.cartes) champs.cartes = champs.cartes.map((c) => ({ ...c, icone: `presentation/icones/${c.icone}.png` }));
		champs.logo = `presentation/logos/${page.module ?? 'twake-ai'}.png`;
		return { source, gabarit, champs };
	};

	if (parties) for (const id of parties) if (!p.parties.some((x) => x.id === id)) throw new Error(`partie inconnue : ${id}`);
	const choisies = parties ? p.parties.filter((x) => parties.includes(x.id)) : p.parties;

	const diapos = [];
	if (p.couverture) diapos.push(trouver(p.couverture));
	choisies.forEach((partie, i) => {
		diapos.push({
			source: `plan.yml#${partie.id}`,
			gabarit: 'intercalaire',
			champs: { numero: String(i + 1).padStart(2, '0'), titre: partie.titre[langue], sous_titre: partie.sous_titre[langue], photo: partie.photo },
		});
		for (const reference of partie.diapos) diapos.push(trouver(reference));
	});
	return { diapos, replis: [...replis] };
}
```

`src/lib/presentation/ressources.mjs` :

```js
// Chemins des images et des diapos fixes → octets ({ octets, nom }), au format de genererPresentation.
// lire(chemin relatif à la racine du dépôt) → Promise<Uint8Array> : fs dans Node, fetch dans le navigateur.
export async function chargerRessources(diapos, lire) {
	const charger = async (chemin, source) => {
		try {
			return { octets: await lire(chemin), nom: chemin.split('/').pop() };
		} catch {
			throw new Error(`${source} : fichier introuvable « ${chemin} »`);
		}
	};
	return Promise.all(
		diapos.map(async (d) => {
			if (d.fichier) return { ...d, fixe: (await charger(d.fichier, d.source)).octets };
			const c = { ...d.champs };
			if (c.images) c.images = await Promise.all(c.images.map((x) => charger(x, d.source)));
			if (c.logo) c.logo = await charger(c.logo, d.source);
			if (c.photo) c.photo = await charger(c.photo, d.source);
			if (c.cartes) c.cartes = await Promise.all(c.cartes.map(async (k) => ({ ...k, icone: await charger(k.icone, d.source) })));
			return { ...d, champs: c };
		})
	);
}
```

- [ ] **Step 4 : lancer les tests, vérifier qu'ils passent**

Run : `node --test src/lib/presentation/manifeste.test.mjs src/lib/presentation/ressources.test.mjs`
Attendu : PASS (5 + 2 tests).

- [ ] **Step 5 : commit**

```bash
git add src/lib/presentation/manifeste.mjs src/lib/presentation/manifeste.test.mjs src/lib/presentation/ressources.mjs src/lib/presentation/ressources.test.mjs
git commit -m "Présentation : résolution du plan (repli en français signalé) et chargement des ressources

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7 : contenus pilotes et plan

**Files:**
- Modify: `src/content/docs/fr/index.mdx`, `src/content/docs/en/index.mdx`, `src/content/docs/fr/modules/mail/index.mdx`, `src/content/docs/en/modules/mail/index.mdx`, `src/content/docs/fr/modules/drive/index.mdx`, `astro.config.mjs`
- Create: `src/content/docs/fr/technologie/twake-iam/index.mdx`, `src/content/docs/en/technologie/twake-iam/index.mdx`, `presentation/plan.yml`

**Interfaces:**
- Consumes : schéma de la tâche 3 (validé par `astro check` et les builds) ; fichiers de la tâche 4 (`diapo-*.png`, `schema.pptx`).
- Produces : les pages et le plan que lit la CLI (tâche 8). Les textes viennent de la V7 (diapos 1, 16, 22, 27, 51, 53 FR et EN) ; corrections : « abscence » → « absence », deux-points final de la carte 1 de Mail → point. Les notes de la V7 anglaise sont en français : les notes des pages anglaises en sont la traduction.

- [ ] **Step 1 : couverture (accueil FR et EN)**

Dans `src/content/docs/fr/index.mdx`, ajouter au frontmatter, après `pagefind: false` :

```yaml
diapos:
  - id: couverture
    gabarit: couverture
    surtitre: PRÉSENTATION GÉNÉRALE · TWAKE.AI
    titre: La suite collaborative
    accent: souveraine
    texte: Messagerie, agenda, visio, documents, chat et IA dans un espace de travail unique, ouvert et hébergé en France.
    notes: "Twake.ai : la suite collaborative souveraine, open source, conçue et opérée par LINAGORA."
```

Dans `src/content/docs/en/index.mdx`, au même endroit :

```yaml
diapos:
  - id: couverture
    gabarit: couverture
    surtitre: GENERAL PRESENTATION · TWAKE.AI
    titre: The sovereign
    accent: collaborative suite
    texte: Mail, calendar, video, documents, chat and AI in a single, open workspace hosted in France.
    notes: "Twake.ai: the sovereign, open source collaborative suite, designed and operated by LINAGORA."
```

- [ ] **Step 2 : Mail (FR et EN)**

Dans `src/content/docs/fr/modules/mail/index.mdx`, ajouter au frontmatter, avant `sidebar:` :

```yaml
diapos:
  - id: mail
    gabarit: module
    titre: L’email à l’ère du cloud et de l’IA
    sous_titre: Twake Mail, la première messagerie universelle basée sur JMAP
    texte: |-
      Twake Mail est construit sur le serveur Apache James, développé au sein de la Fondation Apache.
      C’est la solution de messagerie collaborative qui réduit votre impact environnemental.
      Elle s’intègre de manière transparente aux autres composants de Twake Workplace.
    images: [./diapo-mobile.png, ./diapo-web.png]
    legendes: [Application mobile, Client web]
    cartes:
      - icone: feuille
        titre: Innovation et frugalité
        texte: JMAP, protocole sans état, fiable sur des réseaux instables tout en économisant la batterie.
      - icone: eclair
        titre: UX efficace et fonctions avancées
        texte: Délégation, signatures multiples, règles de tri, messages d’absence, transfert, quotas multiples, corbeille double fond, boîtes partagées…
      - icone: jauge
        titre: Rapidité
        texte: Usage multi-appareils, envoi d’e-mails et échange de données en temps réel.
    notes: "Twake Mail : messagerie universelle JMAP, construite sur Apache James."
```

Dans `src/content/docs/en/modules/mail/index.mdx`, au même endroit :

```yaml
diapos:
  - id: mail
    gabarit: module
    titre: Email in the cloud and AI era
    sous_titre: Twake Mail, the first universal mailbox built on JMAP
    texte: |-
      Twake Mail is built on Apache James, developed within the Apache Foundation.
      It is the collaborative email solution that reduces your environmental footprint.
      It integrates seamlessly with the other Twake Workplace components.
    images: [./diapo-mobile.png, ./diapo-web.png]
    legendes: [Mobile app, Web client]
    cartes:
      - icone: feuille
        titre: Innovation and frugality
        texte: JMAP, a stateless protocol, reliable on unstable networks while saving battery.
      - icone: eclair
        titre: Efficient UX and advanced features
        texte: Delegation, multiple signatures, sorting rules, out-of-office replies, forwarding, multiple quotas, two-level trash, shared mailboxes…
      - icone: jauge
        titre: Speed
        texte: Multi-device use, real-time email sending and data exchange.
    notes: "Twake Mail: universal JMAP email, built on Apache James."
```

- [ ] **Step 3 : Drive (FR ; pas de page anglaise, repli attendu)**

Dans `src/content/docs/fr/modules/drive/index.mdx`, ajouter au frontmatter, avant `sidebar:` :

```yaml
diapos:
  - id: drive
    gabarit: module
    titre: Capitalisez sur vos connaissances et documents
    sous_titre: Des dossiers partagés sécurisés, synchronisés et administrés de façon centralisée
    points:
      - Interface web rapide et intuitive
      - Synchronisation en temps réel sur votre PC
      - "Administration centralisée des partages et des groupes : partages nominatifs, partages par lien, mots de passe, durée de validité…"
      - 3 audits de sécurité et tests d’intrusion
    encart:
      titre: B2C
      valeur: "60 000+"
      texte: utilisateurs
    images: [./diapo-mobile.png, ./diapo-web.png]
    legendes: [Client de synchronisation, Client web]
    cartes:
      - icone: synchro
        titre: Sauvegardes
        texte: Fichiers accessibles sur votre PC et sauvegardés sur le web ; historique des versions conservé.
      - icone: eclair
        titre: Temps réel
        texte: Diffusion rapide des modifications pour sécuriser le travail collaboratif et éviter les conflits.
      - icone: equipe
        titre: Administration
        texte: Gestion centralisée des partages et des groupes de partage dynamiques.
      - icone: ecrans
        titre: Multiplateforme
        texte: Tous navigateurs et systèmes.
    notes: "Twake Drive : partage sécurisé, synchronisation, audits de sécurité et tests d’intrusion, 60 000+ utilisateurs B2C."
```

- [ ] **Step 4 : page Twake IAM (FR et EN) et rubrique Technologie**

`src/content/docs/fr/technologie/twake-iam/index.mdx` :

```mdx
---
title: Twake IAM
description: La fédération d’identité de Twake Workplace, en proxy/broker, avec une interface d’identité unique et stable pour tous les services.
audience: public
sidebar:
  order: 2
diapos:
  - id: schema
    gabarit: fixe
    fichier: ./schema.pptx
    notes: "Twake IAM agit en proxy/broker : chaque connecteur traduit le protocole de l’organisation vers le contrat interne de Twake IAM."
---

Les services de Twake Workplace voient une interface d’identité unique et stable : brancher une nouvelle organisation n’a d’effet que sur Twake IAM.

## Une façade d’identité unique

Les services applicatifs (Twake Mail, Twake Drive, Twake Chat, OnlyOffice, Twake Workplace, Twake AI, la console d’administration…) ne connaissent que Twake IAM : OIDC ou SAML pour l’authentification, REST ou LDAP pour l’annuaire.

Twake IAM s’appuie sur trois briques open source :

| Brique | Rôle |
|---|---|
| CrowdSec | Fail2Ban moderne et open source ; liste d’adresses IP à bannir enrichie par la communauté ; tableau de bord intégrable à un SIEM |
| LemonLDAP::NG | Fournisseur d’identité OIDC, SAML et CAS ; SSO, sessions, MFA, ACL ; fédération de plusieurs fournisseurs d’identité |
| LDAP-REST | Annuaire unifié exposé en REST ; vue normalisée des utilisateurs ; groupes, rôles, attributs |

## Chaque organisation garde son fournisseur d’identité

Chaque organisation cliente conserve son fournisseur d’identité et son annuaire, même hétérogènes : par exemple Keycloak (OIDC) avec Active Directory, ADFS (SAML) avec Active Directory, Authentik (OIDC) avec OpenLDAP, FranceConnect+ et AgentConnect, ou Entra ID (OIDC) avec un annuaire interne.

Ajouter une organisation, c’est :

- configurer son fournisseur d’identité dans LemonLDAP::NG ;
- faire correspondre son annuaire à LDAP-REST ;
- sans aucune modification des services Twake.

## Un contrat stable pour les services

- Un seul fournisseur d’identité OIDC et SAML : Twake IAM.
- Une seule API d’annuaire : LDAP-REST.
- Un schéma d’attributs normalisé et des identifiants stables.

Cette stabilité apporte la sécurité, une maintenance moindre et des économies.
```

`src/content/docs/en/technologie/twake-iam/index.mdx` :

```mdx
---
title: Twake IAM
description: Twake Workplace identity federation as a proxy/broker, with a single, stable identity interface for every service.
audience: public
sidebar:
  order: 2
diapos:
  - id: schema
    gabarit: fixe
    fichier: ./schema.pptx
    notes: "Twake IAM acts as a proxy/broker: each connector translates the organization’s protocol into the internal Twake IAM contract."
---

Twake Workplace services see a single, stable identity interface: connecting a new organization only affects Twake IAM.

## A single identity facade

Application services (Twake Mail, Twake Drive, Twake Chat, OnlyOffice, Twake Workplace, Twake AI, the admin console…) only know Twake IAM: OIDC or SAML for authentication, REST or LDAP for the directory.

Twake IAM relies on three open source building blocks:

| Building block | Role |
|---|---|
| CrowdSec | Modern open source Fail2Ban; community-enriched list of IP addresses to ban; SIEM-ready dashboard |
| LemonLDAP::NG | OIDC, SAML and CAS identity provider; SSO, sessions, MFA, ACL; multi-IdP federation |
| LDAP-REST | Unified directory exposed over REST; normalized view of users; groups, roles, attributes |

## Each organization keeps its identity provider

Each customer organization keeps its own identity provider and directory, even heterogeneous ones: for example Keycloak (OIDC) with Active Directory, ADFS (SAML) with Active Directory, Authentik (OIDC) with OpenLDAP, FranceConnect+ and AgentConnect, or Entra ID (OIDC) with an internal directory.

Adding an organization means:

- configuring its identity provider in LemonLDAP::NG;
- mapping its directory to LDAP-REST;
- with no change to Twake services.

## A stable contract for the services

- A single OIDC and SAML identity provider: Twake IAM.
- A single directory API: LDAP-REST.
- A normalized attribute schema and stable identifiers.

This stability brings security, less maintenance and savings.
```

Dans `astro.config.mjs`, ajouter la rubrique après le groupe « Administration » :

```js
				{
					label: 'Technologie',
					translations: { en: 'Technology' },
					items: [{ autogenerate: { directory: 'technologie' } }],
				},
```

- [ ] **Step 5 : plan de la présentation**

`presentation/plan.yml` :

```yaml
# Ordre de la présentation générée : la couverture, puis chaque partie (intercalaire généré, puis ses diapos).
# Une diapo se désigne par « chemin/de/la/page#id », chemin relatif à src/content/docs/<langue>/.
# Étape 1 (pilote) : couverture, Mail, Drive, Twake IAM.
couverture: index#couverture
parties:
  - id: workplace
    titre:
      fr: "Twake\nWorkplace"
      en: "Twake\nWorkplace"
    sous_titre:
      fr: La suite collaborative souveraine, intelligente et ouverte
      en: The sovereign, intelligent and open collaboration suite
    photo: presentation/photos/workplace.png
    diapos:
      - modules/mail#mail
      - modules/drive#drive
  - id: architecture
    titre:
      fr: Architecture
      en: Architecture
    sous_titre:
      fr: Modularité, fédération d’identité et standards ouverts
      en: Modularity, identity federation and open standards
    diapos:
      - technologie/twake-iam#schema
```

- [ ] **Step 6 : vérifier**

```bash
cd /home/mmaudet/work/twake-academy && set -o pipefail && npx astro check && npm run check:leaks && npm run build:interne && npm run check:links
```

Attendu : `astro check` sans erreur (schéma `diapos:` validé), `check:leaks OK (public)` (aucun `.pptx`), les deux builds passent, `check:links OK`. La page `/fr/technologie/twake-iam/` existe dans les deux builds.

- [ ] **Step 7 : commit**

```bash
git add src/content/docs/fr/index.mdx src/content/docs/en/index.mdx src/content/docs/fr/modules/mail/index.mdx src/content/docs/en/modules/mail/index.mdx src/content/docs/fr/modules/drive/index.mdx src/content/docs/fr/technologie src/content/docs/en/technologie astro.config.mjs presentation/plan.yml
git commit -m "Présentation pilote : diapos de l'accueil, de Mail et de Drive, page Twake IAM (rubrique Technologie), plan

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8 : commande npm run presentation et comparaison avec la V7

**Files:**
- Create: `scripts/presentation.mjs`
- Modify: `package.json` (script `presentation`)
- Test: `scripts/presentation.test.mjs`

**Interfaces:**
- Consumes : `diaposSchema` (tâche 3), `genererPresentation` (tâche 5), `verifierPptx` (tâche 5), `resoudrePlan` (tâche 6), `chargerRessources` (tâche 6), contenus et plan (tâche 7).
- Produces :
  - `lirePages(racine?) → Promise<Map>` (pages avec diapos, validées) ;
  - `construirePresentation({ racine?, langue, parties? }) → Promise<{ octets: Uint8Array, replis: string[] }>` ;
  - CLI : `npm run presentation -- --langue fr|en [--parties a,b] [--sortie fichier.pptx]` (défaut : `dist/presentation/twake-ai-<langue>.pptx`).

- [ ] **Step 1 : écrire le test qui échoue**

`scripts/presentation.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construirePresentation, lirePages } from './presentation.mjs';
import { verifierPptx } from '../src/lib/presentation/verifier.mjs';

test('présentation complète en français : valide, sans repli', async () => {
	const { octets, replis } = await construirePresentation({ langue: 'fr' });
	const v = await verifierPptx(octets);
	assert.deepEqual(v.problemes, []);
	assert.deepEqual(replis, []);
	assert.equal(v.diapos.length, 6);
	assert.match(v.diapos[0].texte, /La suite collaborative\nsouveraine/);
	assert.match(v.diapos[2].texte, /Twake Mail, la première messagerie universelle basée sur JMAP/);
	assert.match(v.diapos[3].texte, /60 000\+/);
	assert.match(v.diapos[5].texte, /Twake IAM/);
});

test('présentation complète en anglais : Drive repris en français et signalé', async () => {
	const { octets, replis } = await construirePresentation({ langue: 'en' });
	const v = await verifierPptx(octets);
	assert.deepEqual(v.problemes, []);
	assert.deepEqual(replis, ['modules/drive']);
	assert.match(v.diapos[0].texte, /The sovereign\ncollaborative suite/);
	assert.match(v.diapos[5].notes, /proxy\/broker/);
});

test('sélection d’une partie : intercalaire numéroté 01', async () => {
	const v = await verifierPptx((await construirePresentation({ langue: 'fr', parties: ['architecture'] })).octets);
	assert.equal(v.diapos.length, 3);
	assert.match(v.diapos[1].texte, /^01$/m);
});

test('les pages avec des diapos sont lues et validées', async () => {
	const pages = await lirePages();
	assert.deepEqual([...pages.keys()].sort(), ['en/index', 'en/modules/mail', 'en/technologie/twake-iam', 'fr/index', 'fr/modules/drive', 'fr/modules/mail', 'fr/technologie/twake-iam']);
});
```

- [ ] **Step 2 : lancer le test, vérifier qu'il échoue**

Run : `node --test scripts/presentation.test.mjs`
Attendu : FAIL, `Cannot find module './presentation.mjs'`.

- [ ] **Step 3 : écrire la CLI**

`scripts/presentation.mjs` :

```js
#!/usr/bin/env node
// Génère la présentation Twake.ai depuis les pages du site.
//   npm run presentation -- --langue fr|en [--parties workplace,architecture] [--sortie fichier.pptx]
// Défaut : dist/presentation/twake-ai-<langue>.pptx. Les diapos anglaises manquantes sont reprises en français (signalé).
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parse as lireYaml } from 'yaml';
import { z } from 'astro/zod';
import { diaposSchema } from '../src/lib/presentation/schema.mjs';
import { resoudrePlan } from '../src/lib/presentation/manifeste.mjs';
import { chargerRessources } from '../src/lib/presentation/ressources.mjs';
import { genererPresentation } from '../src/lib/presentation/generer.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Pages qui portent des diapos : Map « fr/modules/mail » → { diapos, module, dossier }. */
export async function lirePages(racine = RACINE) {
	const pages = new Map();
	const base = join(racine, 'src/content/docs');
	for (const fichier of (await readdir(base, { recursive: true })).map((f) => f.replaceAll('\\', '/')).sort()) {
		if (!/\.mdx?$/.test(fichier)) continue;
		const entete = /^---\n([\s\S]*?)\n---/.exec(await readFile(join(base, fichier), 'utf8'));
		const data = entete ? (lireYaml(entete[1]) ?? {}) : {};
		if (!data.diapos) continue;
		const r = diaposSchema.safeParse(data.diapos);
		if (!r.success) throw new Error(`${fichier} : diapos invalides\n${z.prettifyError(r.error)}`);
		const [langue] = fichier.split('/');
		let cle = fichier.replace(/\.mdx?$/, '').replace(/\/index$/, '');
		if (cle === langue) cle = `${langue}/index`;
		pages.set(cle, { diapos: r.data, module: data.module, dossier: `src/content/docs/${dirname(fichier)}` });
	}
	return pages;
}

export async function construirePresentation({ racine = RACINE, langue, parties }) {
	const lireTexte = (c) => readFile(join(racine, c), 'utf8');
	const plan = lireYaml(await lireTexte('presentation/plan.yml'));
	const textes = lireYaml(await lireTexte('presentation/textes.yml'))[langue];
	if (!textes) throw new Error(`presentation/textes.yml : langue « ${langue} » absente`);
	const { diapos, replis } = resoudrePlan({ plan, pages: await lirePages(racine), langue, parties });
	const chargees = await chargerRessources(diapos, async (c) => new Uint8Array(await readFile(join(racine, c))));
	let commit = 'inconnu';
	try {
		commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
	} catch {}
	const octets = await genererPresentation({
		gabarits: new Uint8Array(await readFile(join(racine, 'presentation/gabarits.pptx'))),
		diapos: chargees,
		textes,
		meta: { titre: textes.titre_document, langue, date: new Date(), commit },
	});
	return { octets, replis };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { values } = parseArgs({ options: { langue: { type: 'string', default: 'fr' }, parties: { type: 'string' }, sortie: { type: 'string' } } });
	const sortie = values.sortie ?? `dist/presentation/twake-ai-${values.langue}.pptx`;
	try {
		const { octets, replis } = await construirePresentation({ langue: values.langue, parties: values.parties?.split(',').map((p) => p.trim()) });
		await mkdir(dirname(sortie), { recursive: true });
		await writeFile(sortie, octets);
		if (replis.length) console.warn(`Diapos reprises en français (page ${values.langue} absente ou incomplète) : ${replis.join(', ')}`);
		console.log(`Présentation écrite : ${sortie}`);
	} catch (erreur) {
		console.error(erreur.message);
		process.exit(1);
	}
}
```

Dans `package.json`, ajouter le script (après `check:images`) :

```json
    "presentation": "node scripts/presentation.mjs"
```

- [ ] **Step 4 : lancer les tests, vérifier qu'ils passent**

Run : `node --test scripts/presentation.test.mjs && npm test`
Attendu : PASS (4 tests), puis toute la suite `npm test` au vert.

- [ ] **Step 5 : générer et comparer à la V7**

```bash
cd /home/mmaudet/work/twake-academy && set -o pipefail && npm run presentation -- --langue fr && npm run presentation -- --langue en
S=/tmp/claude-1000/-home-mmaudet-work-twake-academy/apercu-pilote && rm -rf "$S" && mkdir -p "$S" && \
soffice --headless --convert-to pdf --outdir "$S" dist/presentation/twake-ai-fr.pptx dist/presentation/twake-ai-en.pptx "temp/Twake.ai - presentation generale FULL - FR V7.pptx" >/dev/null && \
pdftoppm -r 60 -png "$S/twake-ai-fr.pdf" "$S/fr" && pdftoppm -r 60 -png "$S/twake-ai-en.pdf" "$S/en" && \
for n in 1 16 22 27 51 53; do pdftoppm -r 60 -png -f $n -l $n "$S/Twake.ai - presentation generale FULL - FR V7.pdf" "$S/v7-$n"; done && \
montage "$S"/v7-1-*.png "$S"/fr-1.png "$S"/v7-16-*.png "$S"/fr-2.png "$S"/v7-22-*.png "$S"/fr-3.png "$S"/v7-27-*.png "$S"/fr-4.png "$S"/v7-51-*.png "$S"/fr-5.png "$S"/v7-53-*.png "$S"/fr-6.png -tile 2x6 -geometry +4+4 "$S/comparaison-fr.png" && \
montage "$S"/en-*.png -tile 2x3 -geometry +4+4 "$S/pilote-en.png"
```

Attendu : « Présentation écrite » deux fois, l'avertissement « Diapos reprises en français … modules/drive » pour l'anglais. Lire `comparaison-fr.png` (V7 à gauche, généré à droite) et `pilote-en.png` avec l'outil Read : textes à leur place, sans débordement, images entières, cartes alignées, numéros de page justes (3, 4, 6). Écarts attendus et acceptés : logos Apache James et pastilles des systèmes absents, intercalaire « Architecture » sans photo (cadre retiré), numéros d'intercalaire 01 et 02. Tout autre écart se corrige dans `correspondance-v7.mjs` (puis tâche 4, étape 4) ou dans le générateur, avec un test.

- [ ] **Step 6 : commit**

```bash
git add scripts/presentation.mjs scripts/presentation.test.mjs package.json
git commit -m "Présentation : npm run presentation (FR/EN, sélection de parties), contrôlé par npm test

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9 : documentation, vérification complète et validation du pilote

**Files:**
- Modify: `docs/superpowers/specs/2026-11-21-presentation-generee-design.md` (ajustements de l'étape 1), `docs/DECISIONS.md`, `README.md` (commande)

- [ ] **Step 1 : mettre la spécification à jour**

Dans la spec :

- section 2, exemple `diapos:` et schéma : remplacer `texte` seul par « `texte` ou `points` (un seul des deux) », ajouter `legendes` (2) et `encart` (`titre`, `valeur`, `texte`, avec 4 cartes) au gabarit `module` ; la couverture a `surtitre`, `titre`, `accent`, `texte`.
- section 2, plan : la `photo` d'une partie est facultative (sans photo, le cadre de l'intercalaire est retiré) ; les intercalaires sont numérotés dans l'ordre de la présentation générée (01, 02…).
- section 3 : ajouter `presentation/textes.yml` (devise et piliers par langue, repères `{{t.…}}`) et les conventions `si:` (forme ou image facultative) et `{{chemin}}` (nom d'image) ; noter que les notes sont générées depuis le champ `notes` (ou reprises de la diapo fixe).
- section 8, étape 1 : gabarits `couverture`, `intercalaire`, `module` (3 et 4 cartes) ; le gabarit `cartes` passe à l'étape 2.
- Analyse de la V7 : ajouter « les notes de la V7 anglaise sont en français : les pages anglaises portent leur traduction ».

- [ ] **Step 2 : décision et commande**

Ajouter à `docs/DECISIONS.md` :

```markdown
- **Présentation, étape 1 (moteur et pilote)** — 2026-11-21. — Gabarit `presentation/gabarits.pptx` construit depuis la V7 par `presentation/outils/construire-gabarits.mjs` (formes désignées par leur nom, les identifiants diffèrent entre FR et EN) ; générateur pur `src/lib/presentation/` (JSZip, @xmldom/xmldom) partagé par la CLI et, à l'étape 3, par le navigateur ; images ajustées à leur cadre sans déformation ; notes générées ; `npm run presentation` contrôlé par `npm test`. Les diapos sont retirées des données du build public et aucun `.pptx` n'y est admis (`check:leaks`).
```

Dans `README.md`, au tableau des commandes, ajouter avant la ligne `npm run check` :

```markdown
| `npm run presentation -- --langue fr\|en [--parties a,b]` | Présentation Twake.ai générée depuis les pages (`dist/presentation/`) |
```

- [ ] **Step 3 : vérification complète**

Run : `cd /home/mmaudet/work/twake-academy && set -o pipefail && npm run check`
Attendu : tests, images, `astro check`, fuite, deux builds et liens au vert.

- [ ] **Step 4 : commit**

```bash
git add docs/superpowers/specs/2026-11-21-presentation-generee-design.md docs/DECISIONS.md README.md
git commit -m "Présentation, étape 1 : spécification ajustée, décision et commande documentées

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 5 : validation par Michel, puis publication**

Montrer à Michel `comparaison-fr.png` et `pilote-en.png`, et lui donner les deux fichiers `dist/presentation/twake-ai-{fr,en}.pptx` à ouvrir dans OnlyOffice et PowerPoint (aucune demande de réparation, textes et notes modifiables). Après son accord seulement : `scripts/deploy-k8s.sh` (la page Twake IAM devient publique), puis vérifier `https://twake-academy.twake.app/fr/technologie/twake-iam/` (200) et l'absence de `.pptx` sur le site public.
