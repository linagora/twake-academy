// Serveur HTTP de bout en bout, appelé par le client MCP du SDK (Streamable HTTP).

import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { request } from 'node:http';
import { after, before, test } from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { creerServeurHttp } from '../src/serveur.mjs';
import { SITE, petitMoteur, petitSite } from './donnees.mjs';

const dist = petitSite();
let serveur;
let port;
let client;

before(async () => {
	serveur = creerServeurHttp(petitMoteur(dist));
	await new Promise((resolve) => serveur.listen(0, '127.0.0.1', resolve));
	port = serveur.address().port;
	client = new Client({ name: 'test', version: '1.0.0' });
	await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)));
});
after(async () => {
	await client?.close();
	await new Promise((resolve) => serveur.close(resolve));
	rmSync(dist, { recursive: true, force: true });
});

const texte = (resultat) => resultat.content.map((bloc) => bloc.text).join('\n');

/** Requête HTTP brute (en-tête Host choisi). */
function brute(chemin, { methode = 'GET', hote = `127.0.0.1:${port}`, corps } = {}) {
	return new Promise((resolve, reject) => {
		const req = request(
			{ host: '127.0.0.1', port, path: chemin, method: methode, headers: { Host: hote, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' } },
			(res) => {
				let donnees = '';
				res.on('data', (morceau) => (donnees += morceau));
				res.on('end', () => resolve({ status: res.statusCode, corps: donnees }));
			}
		);
		req.on('error', reject);
		req.end(corps);
	});
}

test('trois outils en lecture seule, instructions du serveur', async () => {
	const { tools } = await client.listTools();
	assert.deepEqual(tools.map((outil) => outil.name).sort(), ['lire_page', 'lister_videos', 'rechercher']);
	for (const outil of tools) assert.equal(outil.annotations?.readOnlyHint, true);
	const rechercher = tools.find((outil) => outil.name === 'rechercher');
	assert.deepEqual(rechercher.inputSchema.required, ['question']);
	assert.deepEqual(rechercher.inputSchema.properties.module.enum, ['agenda', 'drive', 'mail']);
	assert.match(client.getInstructions() ?? '', /Twake\.ai/);
});

test('rechercher : passages en Markdown avec leurs liens et la consigne de citer', async () => {
	const resultat = await client.callTool({ name: 'rechercher', arguments: { question: 'envoyer un fichier avec un lien', limite: 3 } });
	assert.ok(!resultat.isError);
	const t = texte(resultat);
	assert.match(t, /Citez les liens des pages/);
	assert.match(t, new RegExp(`^### 1\\. \\[.+\\]\\(${SITE}/fr/\\S+\\)$`, 'm'));
	assert.ok((t.match(/^### \d\./gm) ?? []).length <= 3);
});

test('rechercher : arguments invalides refusés', async () => {
	const trop = await client.callTool({ name: 'rechercher', arguments: { question: 'x'.repeat(501) } });
	assert.equal(trop.isError, true);
	const limite = await client.callTool({ name: 'rechercher', arguments: { question: 'Drive', limite: 50 } });
	assert.equal(limite.isError, true);
});

test('lire_page : page publique lue, URL hors du site refusée', async () => {
	const page = await client.callTool({ name: 'lire_page', arguments: { url: `${SITE}/fr/modules/drive/lien-securise/#etapes` } });
	assert.ok(!page.isError);
	assert.match(texte(page), /^# Partager un fichier par lien sécurisé$/m);
	assert.match(texte(page), /\[Partager par lien sécurisé\]\(https:\/\/www\.youtube\.com\/watch\?v=vidFR1\)/);
	assert.match(texte(page), /## Bon à savoir/);
	const refusee = await client.callTool({ name: 'lire_page', arguments: { url: 'https://twake-academy-interne.twake.app/fr/faq/' } });
	assert.equal(refusee.isError, true);
	assert.match(texte(refusee), /URL refusée/);
});

test('lister_videos : titre, lien YouTube et page', async () => {
	const t = texte(await client.callTool({ name: 'lister_videos', arguments: { module: 'mail' } }));
	assert.match(t, /1 démo\(s\) vidéo/);
	assert.match(t, /\[Message d’absence\]\(https:\/\/www\.youtube\.com\/watch\?v=vidFR2\) — page : \[Activer un message d’absence\]\(https:\/\/twake-academy\.twake\.app\/fr\/modules\/mail\/message-absence\/\)/);
	assert.doesNotMatch(t, /Bientôt/);
});

test('HTTP : hôte inconnu refusé (DNS rebinding), sonde de santé, autres chemins', async () => {
	const initialiser = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
	assert.equal((await brute('/mcp', { methode: 'POST', hote: 'evil.example', corps: initialiser })).status, 403);
	assert.equal((await brute('/mcp', { methode: 'POST', hote: 'twake-academy.twake.app', corps: initialiser })).status, 200);
	assert.equal((await brute('/_sante', { hote: '10.1.2.3:8080' })).status, 204);
	assert.equal((await brute('/fr/faq/')).status, 404);
	assert.equal((await brute('/mcp', { methode: 'POST', corps: 'x'.repeat(70 * 1024) })).status, 413);
});
