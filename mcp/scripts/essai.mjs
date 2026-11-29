#!/usr/bin/env node
// Essai de bout en bout par un vrai client MCP (SDK) : questions en langage naturel, en français et en
// anglais (dont des reformulations), lecture d'une page, URL refusée, liste des vidéos ; rang de la page
// attendue et latence de chaque appel.
//
//   node scripts/essai.mjs [URL du point MCP]     (défaut : http://127.0.0.1:8080/mcp)

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { QUESTIONS } from './questions.mjs';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:8080/mcp');

const texte = (resultat) => resultat.content.map((bloc) => bloc.text ?? '').join('\n');
const client = new Client({ name: 'twake-academy-essai', version: '1.0.0' });
await client.connect(new StreamableHTTPClientTransport(url));
const { tools } = await client.listTools();
console.log(`Outils : ${tools.map((outil) => outil.name).join(', ')}\n`);

const latences = [];
let trouves = 0;
for (const { attendu, ...arguments_ } of QUESTIONS) {
	const debut = performance.now();
	const resultat = await client.callTool({ name: 'rechercher', arguments: { limite: 5, ...arguments_ } });
	const ms = performance.now() - debut;
	latences.push(ms);
	const urls = [...texte(resultat).matchAll(/^### \d+\. \[.*\]\((\S+)\)$/gm)].map((m) => new URL(m[1]).pathname);
	const rang = urls.findIndex((chemin) => new RegExp(`^${attendu}$`).test(chemin)) + 1;
	if (rang > 0 && rang <= 3) trouves++;
	console.log(`${rang > 0 && rang <= 3 ? 'OK ' : 'NON'} rang ${rang || '-'} · ${ms.toFixed(0)} ms · « ${arguments_.question} »${arguments_.module ? ` (module ${arguments_.module})` : ''}`);
	for (const chemin of urls.slice(0, 3)) console.log(`      ${chemin}`);
}
latences.sort((a, b) => a - b);
console.log(`\n${trouves}/${QUESTIONS.length} pages attendues dans les 3 premiers ; latence médiane ${latences[latences.length >> 1].toFixed(0)} ms, max ${latences.at(-1).toFixed(0)} ms.\n`);

const page = await client.callTool({ name: 'lire_page', arguments: { url: 'https://twake-academy.twake.app/fr/modules/drive/lien-securise/#bon-à-savoir' } });
console.log(`lire_page : ${texte(page).split('\n').slice(0, 3).join(' | ')} (${texte(page).length} caractères)`);
for (const refusee of ['https://twake-academy-interne.twake.app/fr/faq/', 'https://example.com/fr/faq/', '/fr/_tests/fuite/']) {
	const reponse = await client.callTool({ name: 'lire_page', arguments: { url: refusee } });
	console.log(`lire_page ${refusee} : ${reponse.isError ? 'refusée' : 'ACCEPTÉE'} (${texte(reponse)})`);
}
const videos = await client.callTool({ name: 'lister_videos', arguments: { module: 'mail', langue: 'en' } });
console.log(`lister_videos mail en : ${texte(videos).split('\n')[0]}`);
await client.close();
if (trouves < QUESTIONS.length * 0.75) process.exitCode = 1;
