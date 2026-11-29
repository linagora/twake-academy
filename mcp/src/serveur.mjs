#!/usr/bin/env node
// Serveur MCP de Twake Academy : Streamable HTTP sans état sur /mcp, lecture seule.
// Aucune question n'est journalisée : seuls le démarrage et les erreurs le sont.
//
// Variables : PORT (8080), MCP_DONNEES (index et vecteurs, ../../dist/mcp), MCP_MODELES (modèle, ../modeles),
// MCP_HOTES (hôtes permis, séparés par des virgules), MCP_THREADS (fils de calcul du modèle, 1).

import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostHeaderValidation, originValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { LIMITES } from './config.mjs';
import { chargerEncodeur } from './embeddings.mjs';
import { Moteur, chargerIndex } from './moteur.mjs';
import { creerServeurMcp } from './outils.mjs';

const HOTES_PAR_DEFAUT = ['twake-academy.twake.app', 'localhost', '127.0.0.1', '[::1]'];

const journaliser = (contexte) => (cause) => console.error(`${contexte} : ${cause?.name ?? 'Error'} : ${String(cause?.message ?? cause).slice(0, 300)}`);

/**
 * Serveur HTTP : `/mcp` (MCP), `/_sante` (sondes). Les hôtes et origines hors de la liste sont refusés
 * (protection contre le DNS rebinding) ; `/_sante` reste ouvert aux sondes, qui appellent l'adresse du pod.
 * @param {Moteur} moteur
 * @param {{ hotes?: string[] }} [options]
 */
export function creerServeurHttp(moteur, { hotes = HOTES_PAR_DEFAUT } = {}) {
	const onerror = journaliser('Erreur MCP');
	const gestionnaire = createMcpHandler(() => creerServeurMcp(moteur), { onerror, maxRequestBodySize: LIMITES.corps });
	const mcp = toNodeHandler(gestionnaire, { onerror, maxRequestBodySize: LIMITES.corps });
	const hoteValide = hostHeaderValidation(hotes);
	const origineValide = originValidation(hotes);
	return createServer((req, res) => {
		const chemin = (req.url ?? '/').split('?')[0];
		if (chemin === '/_sante') {
			res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
			return;
		}
		if (chemin !== '/mcp' && chemin !== '/mcp/') {
			res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Serveur MCP de Twake Academy : point d’accès /mcp.\n');
			return;
		}
		if (!hoteValide(req, res) || !origineValide(req, res)) return;
		res.setHeader('Cache-Control', 'no-store');
		res.setHeader('X-Content-Type-Options', 'nosniff');
		mcp(req, res).catch(journaliser('Erreur HTTP'));
	});
}

/** Charge l'index, les vecteurs et le modèle, puis renvoie le moteur prêt à répondre. */
export async function chargerMoteur({ donnees, modeles, threads = 1 }) {
	const { index, vecteurs, dimension } = chargerIndex(donnees);
	const encodeur = await chargerEncodeur({ dossier: modeles, threads });
	const encoder = async (question) => (await encodeur([question], 'question'))[0];
	await encoder('Twake.ai'); // premier calcul (préparation du modèle) avant d'ouvrir le port
	return new Moteur(index, { vecteurs, dimension, encoder });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const ici = dirname(fileURLToPath(import.meta.url));
	const debut = Date.now();
	const moteur = await chargerMoteur({
		donnees: process.env.MCP_DONNEES ?? join(ici, '..', '..', 'dist', 'mcp'),
		modeles: process.env.MCP_MODELES ?? join(ici, '..', 'modeles'),
		threads: Number(process.env.MCP_THREADS) || 1,
	});
	const hotes = process.env.MCP_HOTES ? process.env.MCP_HOTES.split(',').map((h) => h.trim()).filter(Boolean) : HOTES_PAR_DEFAUT;
	const port = Number(process.env.PORT) || 8080;
	const serveur = creerServeurHttp(moteur, { hotes });
	serveur.listen(port, () => {
		const { pages, passages } = moteur.index;
		console.log(`Serveur MCP de Twake Academy prêt en ${((Date.now() - debut) / 1000).toFixed(1)} s sur le port ${port} : ${pages.length} pages, ${passages.length} passages (${moteur.site}).`);
	});
	const arreter = () => serveur.close(() => process.exit(0));
	process.on('SIGTERM', arreter);
	process.on('SIGINT', arreter);
}
