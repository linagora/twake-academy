#!/usr/bin/env node
// Télécharge le modèle d'embeddings à la révision épinglée (src/config.mjs) et vérifie chaque fichier
// (SHA-256). Sert à la construction de l'image et au développement ; le serveur, lui, ne télécharge rien.
//
//   node scripts/telecharger-modele.mjs [dossier]     (défaut : modeles/, à côté de ce script)

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODELE } from '../src/config.mjs';

const dossier = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'modeles');
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
let erreurs = 0;

for (const [fichier, attendu] of Object.entries(MODELE.fichiers)) {
	const cible = join(dossier, MODELE.id, fichier);
	if (existsSync(cible) && sha256(readFileSync(cible)) === attendu) continue;
	const url = `https://huggingface.co/${MODELE.id}/resolve/${MODELE.revision}/${fichier}`;
	const reponse = await fetch(url);
	if (!reponse.ok) throw new Error(`${url} : HTTP ${reponse.status}`);
	const contenu = Buffer.from(await reponse.arrayBuffer());
	const obtenu = sha256(contenu);
	if (obtenu !== attendu) {
		console.error(`Empreinte inattendue pour ${fichier} : ${obtenu} (attendue : ${attendu})`);
		erreurs++;
		continue;
	}
	mkdirSync(dirname(cible), { recursive: true });
	writeFileSync(`${cible}.partiel`, contenu);
	renameSync(`${cible}.partiel`, cible);
	console.log(`${fichier} (${(contenu.length / 1e6).toFixed(1)} Mo) vérifié.`);
}
if (erreurs > 0) process.exit(1);
console.log(`Modèle ${MODELE.id}@${MODELE.revision.slice(0, 12)} prêt dans ${dossier}.`);
