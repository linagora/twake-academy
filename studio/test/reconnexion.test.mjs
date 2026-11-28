import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureSession, SessionExpiree, seConnecter, surLaConnexion, surLeSso, surSynapse } from '../lib/browser.mjs';

const SSO = 'https://sso.linagora.com/oauth2/authorize?client_id=x&state=etat-secret';
const SYNAPSE = 'https://matrix.linagora.com/_synapse/client/oidc/callback?code=code-secret';
const IDENTIFIANTS = { identifiant: 'demo@exemple.test', mot_de_passe: 'mdp-tres-secret' };

test('surLeSso, surSynapse : pages du parcours de connexion, et elles seules', () => {
	assert.ok(surLeSso(SSO) && surLaConnexion(SSO));
	assert.ok(surSynapse(SYNAPSE) && surLaConnexion(SYNAPSE));
	for (const url of ['https://mail-ng.linagora.com/', 'https://matrix.linagora.com/_matrix/client/v3/sync', 'https://sso.linagora.com.evil.test/', 'about:blank', 'pas une adresse']) assert.ok(!surLaConnexion(url), url);
});

/** Page factice : formulaire du SSO, puis confirmation de Synapse si `synapse`, puis l'application. */
function pageFactice({ depart = SSO, synapse = false, arrivee = 'https://chat-ng.linagora.com/', motDePasseAccepte = true } = {}) {
	let url = depart;
	const saisies = {};
	const page = {
		saisies,
		url: () => url,
		locator: (selecteur) => ({
			waitFor: async () => {
				if (!surLeSso(url)) throw new Error(`locator.waitFor: Timeout 30000ms exceeded waiting for ${selecteur}`);
			},
			fill: async (valeur) => {
				saisies[selecteur] = valeur;
			},
			press: async () => {
				if (!motDePasseAccepte) return; // le SSO réaffiche son formulaire
				url = synapse ? SYNAPSE : arrivee;
			},
		}),
		getByRole: (role, { name }) => ({
			click: async () => {
				assert.deepEqual([role, name], ['link', 'Continue']);
				url = arrivee;
			},
		}),
		waitForURL: async (predicat) => {
			if (!predicat(new URL(url))) throw new Error(`page.waitForURL: Timeout exceeded. Rempli avec ${saisies['input[name="password"]']} sur ${url}`);
		},
		waitForLoadState: async () => {},
		goto: async () => {},
	};
	return page;
}

test('seConnecter remplit le formulaire du SSO puis confirme la page de Synapse', async () => {
	const page = pageFactice({ synapse: true });
	await seConnecter(page, IDENTIFIANTS);
	assert.equal(page.url(), 'https://chat-ng.linagora.com/');
	assert.equal(page.saisies['input[name="user"]'], IDENTIFIANTS.identifiant);
	assert.equal(page.saisies['input[name="password"]'], IDENTIFIANTS.mot_de_passe);
});

test('seConnecter : un mot de passe refusé échoue sans jamais afficher les identifiants ni le code OIDC', async () => {
	const page = pageFactice({ motDePasseAccepte: false });
	const erreur = await seConnecter(page, IDENTIFIANTS).then(() => null, (e) => e);
	assert.ok(erreur, 'la connexion aurait dû échouer');
	for (const secret of [IDENTIFIANTS.identifiant, IDENTIFIANTS.mot_de_passe, 'etat-secret']) assert.ok(!erreur.message.includes(secret), erreur.message);
	await assert.rejects(seConnecter(pageFactice(), { identifiant: 'x' }), /incomplets/);
});

test('ensureSession reconnecte une page tombée sur le SSO, puis la retrouve sur son application', async () => {
	const page = pageFactice({ arrivee: 'https://chat-ng.linagora.com/rooms' });
	let appels = 0;
	await ensureSession(page, 'https://chat-ng.linagora.com/', { timeout: 10, reconnexion: async (p) => { appels++; await seConnecter(p, IDENTIFIANTS); } });
	assert.equal(appels, 1);
	assert.equal(page.url(), 'https://chat-ng.linagora.com/rooms');
});

test('ensureSession : reconnexion en échec ou retour ailleurs = SessionExpiree, sans code OIDC dans le message', async () => {
	const refus = pageFactice({ motDePasseAccepte: false });
	const erreur = await ensureSession(refus, 'https://chat-ng.linagora.com/', { timeout: 10, reconnexion: (p) => seConnecter(p, IDENTIFIANTS) }).then(() => null, (e) => e);
	assert.ok(erreur instanceof SessionExpiree, String(erreur));
	assert.match(erreur.message, /reconnexion automatique/);
	for (const secret of [IDENTIFIANTS.mot_de_passe, 'etat-secret']) assert.ok(!erreur.message.includes(secret), erreur.message);
	const ailleurs = pageFactice({ arrivee: 'https://autre.exemple.test/?code=code-secret' });
	const erreur2 = await ensureSession(ailleurs, 'https://chat-ng.linagora.com/', { timeout: 10, reconnexion: (p) => seConnecter(p, IDENTIFIANTS) }).then(() => null, (e) => e);
	assert.ok(erreur2 instanceof SessionExpiree);
	assert.ok(!erreur2.message.includes('code-secret'), erreur2.message);
});

test('ensureSession sans reconnexion (compte de Michel) : SessionExpiree comme avant, sans essayer de se connecter', async () => {
	const page = pageFactice();
	await assert.rejects(ensureSession(page, 'https://chat-ng.linagora.com/', { timeout: 10, reconnexion: null }), (e) => e instanceof SessionExpiree && /npm run login/.test(e.message) && !e.message.includes('etat-secret'));
	assert.deepEqual(page.saisies, {});
});

test('ensureSession ne reconnecte pas une page partie ailleurs que sur le parcours de connexion', async () => {
	const page = pageFactice({ depart: 'https://autre.exemple.test/' });
	let appels = 0;
	await assert.rejects(ensureSession(page, 'https://chat-ng.linagora.com/', { timeout: 10, reconnexion: async () => appels++ }), SessionExpiree);
	assert.equal(appels, 0);
});
