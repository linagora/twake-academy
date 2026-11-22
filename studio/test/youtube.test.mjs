import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adresseConnexion, codeDepuisRetour, defiPkce } from '../lib/youtube.mjs';

test('adresse de connexion : client, retour local, portée YouTube, accès hors ligne, PKCE', () => {
	const url = new URL(adresseConnexion({ clientId: 'abc.apps.googleusercontent.com', etat: 'e1', defi: 'd1' }));
	assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
	assert.equal(url.searchParams.get('client_id'), 'abc.apps.googleusercontent.com');
	assert.equal(url.searchParams.get('redirect_uri'), 'http://127.0.0.1:8765/oauth');
	assert.equal(url.searchParams.get('scope'), 'https://www.googleapis.com/auth/youtube.force-ssl');
	assert.equal(url.searchParams.get('access_type'), 'offline');
	assert.equal(url.searchParams.get('prompt'), 'consent');
	assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
	assert.equal(url.searchParams.get('state'), 'e1');
});

test('le code est lu dans l’adresse de retour collée, et l’état est vérifié', () => {
	assert.equal(codeDepuisRetour('http://127.0.0.1:8765/oauth?state=e1&code=4/0Ab&scope=x', 'e1'), '4/0Ab');
	assert.throws(() => codeDepuisRetour('http://127.0.0.1:8765/oauth?state=autre&code=c', 'e1'), /état/);
	assert.throws(() => codeDepuisRetour('http://127.0.0.1:8765/oauth?error=access_denied&state=e1', 'e1'), /access_denied/);
});

test('défi PKCE : vérificateur long et défi en base64url', () => {
	const { verificateur, defi } = defiPkce();
	assert.ok(verificateur.length >= 43);
	assert.match(defi, /^[A-Za-z0-9_-]{43}$/);
});

test('métadonnées : titre « page · produit », description avec étapes et lien vers la page', async () => {
	const { metadonneesVideo, playlistDe } = await import('../lib/youtube.mjs');
	const scenario = { id: 'mail/message-absence', titre: 'Activer un message d’absence', page: '/fr/modules/mail/message-absence/', etapes: [{ titre: 'Ouvrez les paramètres' }, { titre: 'Suite', suite: true }, { titre: 'Enregistrez' }] };
	const m = metadonneesVideo(scenario, 'fr');
	assert.equal(m.title, 'Activer un message d’absence · Twake Mail');
	assert.match(m.description, /https:\/\/twake-academy\.twake\.app\/fr\/modules\/mail\/message-absence\//);
	assert.match(m.description, /1\. Ouvrez les paramètres\n2\. Enregistrez/);
	assert.doesNotMatch(m.description, /Suite/);
	assert.equal(playlistDe('mail/signatures', 'en').title, 'Twake Mail — Tutorials');
	assert.equal(playlistDe('mail/signatures', 'fr').title, 'Twake Mail — Tutoriels');
});

test('métadonnées « Premiers pas » : titre seul, renvoi à la page du module', async () => {
	const { metadonneesVideo } = await import('../lib/youtube.mjs');
	const scenario = { id: 'contacts/premiers-pas', titre: 'Getting started with Twake Contacts', page: '/en/modules/contacts/', etapes: [{ titre: 'Your contacts' }] };
	const m = metadonneesVideo(scenario, 'en');
	assert.equal(m.title, 'Getting started with Twake Contacts');
	assert.match(m.description, /^Discover Twake Contacts in one minute/);
	assert.match(m.description, /https:\/\/twake-academy\.twake\.app\/en\/modules\/contacts\//);
});

test('métadonnées « Premiers pas » animés : pas d’écrans à montrer, des schémas', async () => {
	const { metadonneesVideo } = await import('../lib/youtube.mjs');
	const scenario = { id: 'mcp/premiers-pas', animation: 'mcp/premiers-pas', titre: 'Premiers pas avec MCP Twake.ai', page: '/fr/modules/mcp/', etapes: [{ titre: 'Six serveurs MCP' }] };
	const m = metadonneesVideo(scenario, 'fr');
	assert.match(m.description, /^Découvrez MCP Twake\.ai en une minute, en schémas animés\./);
	assert.match(m.description, /https:\/\/twake-academy\.twake\.app\/fr\/modules\/mcp\//);
	assert.match(metadonneesVideo({ ...scenario, titre: 'Getting started with Twake.ai MCP', page: '/en/modules/mcp/' }, 'en').description, /^Discover Twake\.ai MCP in one minute/);
});

test('métadonnées d’une démonstration : sa première phrase (resume), renvoi à la page du module', async () => {
	const { metadonneesVideo } = await import('../lib/youtube.mjs');
	const scenario = { id: 'mcp/demo-hermes', titre: 'Un agent IA qui agit dans Twake : démonstration avec Hermes', resume: 'Une seule demande en langage courant.', page: '/fr/modules/mcp/', etapes: [{ titre: 'Une demande' }] };
	const m = metadonneesVideo(scenario, 'fr');
	assert.equal(m.title, 'Un agent IA qui agit dans Twake : démonstration avec Hermes · MCP Twake.ai');
	assert.match(m.description, /^Une seule demande en langage courant\.\n\nDémos vidéo, guides et fiches pratiques de MCP Twake\.ai : https:\/\/twake-academy\.twake\.app\/fr\/modules\/mcp\//);
});

test('métadonnées de la présentation générale : titre seul, renvoi à l’accueil, sommaire des chapitres', async () => {
	const { localiser, loadScenario } = await import('../lib/scenario.mjs');
	const { metadonneesVideo } = await import('../lib/youtube.mjs');
	const m = metadonneesVideo(localiser(await loadScenario('presentation/generale'), 'fr'), 'fr');
	assert.equal(m.title, 'Twake.ai en 3 minutes');
	assert.match(m.description, /^La suite collaborative souveraine en un tour/);
	assert.match(m.description, /Démos vidéo, guides et fiches pratiques de chaque module : https:\/\/[^\s]+\/fr\//);
	assert.match(m.description, /Au sommaire :\n• La suite collaborative souveraine\n• Twake Space\n/);
	assert.ok(!m.description.includes('Le guide complet'));
});
