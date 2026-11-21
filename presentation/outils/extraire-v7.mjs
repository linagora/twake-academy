// Extrait le texte de la V7 (diapos et notes) en Markdown, source des pages du site :
//   node presentation/outils/extraire-v7.mjs --fr "temp/…FR V7.pptx" --en "temp/…EN V7.pptx"
// → docs/sources/presentation-twake-v7.fr.md et .en.md
// La diapo 2 (coordonnées des contacts) n'est pas extraite : elle ne va que dans l'annuaire interne.
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { NS, ouvrir, lireXml, lireRels } from '../../src/lib/presentation/ooxml.mjs';

const EXCLUES = new Set([2]);

/** Texte d'une forme, paragraphe par paragraphe (les sauts de ligne a:br deviennent des espaces). */
function texteForme(forme) {
	return [...forme.getElementsByTagNameNS(NS.a, 'p')]
		.map((p) =>
			[...p.childNodes]
				.filter((n) => n.namespaceURI === NS.a && ['r', 'fld', 'br'].includes(n.localName))
				.map((n) => (n.localName === 'br' ? ' ' : n.getElementsByTagNameNS(NS.a, 't')[0]?.textContent ?? ''))
				.join('')
				.replace(/\s+/g, ' ')
				.trim()
		)
		.filter(Boolean);
}

/** Position d'une forme (pour l'ordre de lecture : de haut en bas, puis de gauche à droite). */
function position(forme) {
	const off = forme.getElementsByTagNameNS(NS.a, 'off')[0];
	return off ? { x: Number(off.getAttribute('x')), y: Number(off.getAttribute('y')) } : { x: 0, y: 0 };
}

function blocs(doc) {
	const arbre = doc.getElementsByTagNameNS(NS.p, 'spTree')[0];
	const formes = [...arbre.getElementsByTagNameNS(NS.p, 'sp'), ...arbre.getElementsByTagNameNS(NS.a, 'tbl')];
	return formes
		.map((f) => ({ ...position(f.localName === 'tbl' ? f.parentNode.parentNode.parentNode : f), lignes: texteForme(f) }))
		.filter((b) => b.lignes.length && !(b.lignes.length === 1 && /^\d{1,2}$/.test(b.lignes[0])))
		.sort((a, b) => Math.round(a.y / 150000) - Math.round(b.y / 150000) || a.x - b.x);
}

async function extraire(fichier, langue) {
	const zip = await ouvrir(await readFile(fichier));
	const pres = await lireXml(zip, 'ppt/presentation.xml');
	const rels = await lireRels(zip, 'ppt/presentation.xml');
	const ids = [...pres.getElementsByTagNameNS(NS.p, 'sldId')].map((e) => e.getAttributeNS(NS.r, 'id'));
	const diapos = ids.map((id) => rels.find((r) => r.id === id).cible);
	const titre = langue === 'fr' ? 'Présentation générale Twake.ai, V7 (FR)' : 'Twake.ai general presentation, V7 (EN)';
	const lignes = [
		`# ${titre}`,
		'',
		`Texte extrait de \`${fichier.split('/').pop()}\` par \`presentation/outils/extraire-v7.mjs\` : une section par diapo, les zones de texte dans l'ordre de lecture, puis les notes. La diapo 2 (coordonnées des contacts) n'est pas reprise.`,
		'',
	];
	for (const [i, partie] of diapos.entries()) {
		const n = i + 1;
		if (EXCLUES.has(n)) {
			lignes.push(`## Diapo ${n}`, '', '_Non reprise (coordonnées des contacts)._', '');
			continue;
		}
		const doc = await lireXml(zip, partie);
		lignes.push(`## Diapo ${n}`, '');
		for (const b of blocs(doc)) lignes.push(b.lignes.join('\n'), '');
		const note = (await lireRels(zip, partie)).find((r) => r.type.endsWith('/notesSlide'));
		if (note) {
			const texte = blocs(await lireXml(zip, note.cible))
				.flatMap((b) => b.lignes)
				.filter((l) => !/^\d{1,2}$/.test(l));
			if (texte.length) lignes.push('**Notes :**', '', texte.join('\n'), '');
		}
	}
	return lignes.join('\n');
}

const { values } = parseArgs({ options: { fr: { type: 'string' }, en: { type: 'string' } } });
for (const langue of ['fr', 'en']) {
	if (!values[langue]) continue;
	const sortie = `docs/sources/presentation-twake-v7.${langue}.md`;
	await writeFile(sortie, await extraire(values[langue], langue));
	console.log(`Écrit : ${sortie}`);
}
