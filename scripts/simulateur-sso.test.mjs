import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { personas } from './lib/personas.mjs';
import { createSimulator } from './simulateur-sso.mjs';

const clients = [{ id: 'docaposte', nom: { fr: 'Docaposte' }, groupe: 'docaposte' }];
const people = personas(clients, { staffGroup: 'linagora', staffEmailDomain: 'linagora.com' }, () => [{ nom: 'Prénom Nom', email: 'prenom.nom@exemple.example' }]);

let upstream, simulator, base, received;
before(async () => {
	upstream = createServer((req, res) => {
		received = req.headers;
		res.end('ok');
	}).listen(0);
	simulator = createSimulator({ upstream: `http://127.0.0.1:${upstream.address().port}`, personas: people }).listen(0);
	base = `http://127.0.0.1:${simulator.address().port}`;
});
after(() => {
	upstream.close();
	simulator.close();
});

const get = (path, persona, headers = {}) =>
	fetch(base + path, { redirect: 'manual', headers: { ...(persona ? { Cookie: `kb_persona=${persona}` } : {}), ...headers } });

test('personas : générique par client, invités, LINAGORA, inconnu', () => {
	assert.deepEqual(people.map((person) => person.cle), ['docaposte', 'docaposte-1', 'docaposte-long', 'linagora', 'linagora-equipe', 'inconnu', 'sso-homonyme']);
	assert.equal(people[1].client, 'docaposte');
	assert.deepEqual(people[1].groupes, []);
	assert.deepEqual(people.at(-1).groupes, []);
});

test('sans cookie : redirection vers la page de connexion', async () => {
	const response = await get('/docaposte/fr/');
	assert.equal(response.status, 302);
	assert.equal(response.headers.get('location'), '/oauth2/sign_in');
});

test('choix d’une personne : cookie posé', async () => {
	const response = await get('/oauth2/start?persona=docaposte-1');
	assert.equal(response.status, 302);
	assert.match(response.headers.get('set-cookie'), /kb_persona=docaposte-1/);
});

test('en-têtes forgés par le navigateur remplacés par ceux de la personne', async () => {
	const response = await get('/docaposte/fr/', 'docaposte-1', { 'X-Forwarded-Groups': 'linagora', 'X-Forwarded-Email': 'pirate@example.org' });
	assert.equal(response.status, 200);
	assert.equal(received['x-forwarded-groups'], undefined);
	assert.equal(received['x-forwarded-user'], 'prenom.nom@exemple.example');
	assert.equal(received['x-forwarded-email'], undefined);
});

test('collaborateur : adresse du domaine collaborateurs', async () => {
	await get('/fr/', 'linagora', { 'X-Forwarded-Email': 'pirate@linagora.com' });
	assert.equal(received['x-forwarded-email'], 'collaborateur@linagora.com');
});

test('session SSO homonyme : adresse transmise avec l’identifiant d’un compte client', async () => {
	await get('/docaposte/fr/', 'sso-homonyme');
	assert.equal(received['x-forwarded-user'], 'demo@docaposte.example');
	assert.equal(received['x-forwarded-email'], 'homonyme@example.org');
});

test('personne inconnue : aucun groupe transmis', async () => {
	await get('/docaposte/fr/', 'inconnu', { 'X-Forwarded-Groups': 'docaposte' });
	assert.equal(received['x-forwarded-groups'], undefined);
});

test('userinfo pour l’avatar', async () => {
	assert.equal((await get('/oauth2/userinfo')).status, 401);
	const user = await (await get('/oauth2/userinfo', 'docaposte-1')).json();
	assert.equal(user.user, 'prenom.nom@exemple.example');
	assert.equal(user.preferredUsername, 'Prénom Nom');
});
