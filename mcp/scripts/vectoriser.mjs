#!/usr/bin/env node
// Calcule l'embedding de chaque passage de index.json : vecteurs.bin (Float32, un vecteur par passage,
// dans l'ordre de l'index) et vecteurs.json (modèle, révision, empreinte de l'index lu).
//
//   node scripts/vectoriser.mjs [dossier de l'index] [dossier du modèle]
//   (défauts : ../dist/mcp et modeles/ ; MCP_THREADS : fils de calcul, 2 par défaut)

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODELE } from '../src/config.mjs';
import { chargerEncodeur } from '../src/embeddings.mjs';
import { texteAVectoriser } from '../src/extraction.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
const dossier = process.argv[2] ?? join(ici, '..', '..', 'dist', 'mcp');
const modeles = process.argv[3] ?? join(ici, '..', 'modeles');
const LOT = 16;

const brut = readFileSync(join(dossier, 'index.json'));
const index = JSON.parse(brut.toString('utf8'));
const encoder = await chargerEncodeur({ dossier: modeles, threads: Number(process.env.MCP_THREADS) || 2 });
const debut = Date.now();
const vecteurs = new Float32Array(index.passages.length * MODELE.dimension);
for (let i = 0; i < index.passages.length; i += LOT) {
	const lot = index.passages.slice(i, i + LOT).map((passage) => texteAVectoriser(index, passage));
	(await encoder(lot, 'passage')).forEach((vecteur, k) => vecteurs.set(vecteur, (i + k) * MODELE.dimension));
}
writeFileSync(join(dossier, 'vecteurs.bin'), Buffer.from(vecteurs.buffer));
writeFileSync(
	join(dossier, 'vecteurs.json'),
	`${JSON.stringify(
		{
			modele: MODELE.id,
			revision: MODELE.revision,
			dtype: MODELE.dtype,
			dimension: MODELE.dimension,
			passages: index.passages.length,
			index: createHash('sha256').update(brut).digest('hex'),
		},
		null,
		'\t'
	)}\n`
);
console.log(`${index.passages.length} passages vectorisés en ${((Date.now() - debut) / 1000).toFixed(1)} s → ${join(dossier, 'vecteurs.bin')}`);
