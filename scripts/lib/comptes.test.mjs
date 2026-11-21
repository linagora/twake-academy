import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comptesDepuisInvites, htpasswd, lireHtpasswd, nouveauMotDePasse, planifier, tableNginx } from './comptes.mjs';

const clients = [{ id: 'alpha' }, { id: 'beta' }];
const invites = {
	alpha: [{ nom: 'Prénom Un', email: 'Un@Alpha.example' }],
	beta: [{ nom: 'Prénom Deux', email: 'deux@beta.example' }],
};
const of = (id) => invites[id] ?? [];

test('comptesDepuisInvites : identifiant = adresse en minuscules', () => {
	assert.deepEqual(comptesDepuisInvites(clients, of, 'linagora.com'), [
		{ client: 'alpha', identifiant: 'un@alpha.example', nom: 'Prénom Un' },
		{ client: 'beta', identifiant: 'deux@beta.example', nom: 'Prénom Deux' },
	]);
});

test('comptesDepuisInvites refuse une adresse invalide, collaborateur ou en double', () => {
	const essai = (liste) => () => comptesDepuisInvites([{ id: 'alpha' }], () => liste, 'linagora.com');
	assert.throws(essai([{ nom: 'A', email: 'pas une adresse' }]), /adresse invalide pour A/);
	assert.throws(essai([{ nom: 'B', email: 'b@LINAGORA.com' }]), /domaine collaborateurs/);
	assert.throws(
		() => comptesDepuisInvites(clients, (id) => [{ nom: `P${id}`, email: 'meme@x.example' }], 'linagora.com'),
		/figure déjà chez alpha/
	);
});

test('les messages ne contiennent jamais d’adresse', () => {
	try {
		comptesDepuisInvites([{ id: 'alpha' }], () => [{ nom: 'B', email: 'b@linagora.com' }], 'linagora.com');
	} catch (error) {
		assert.ok(!error.message.includes('b@linagora.com'));
	}
});

test('lireHtpasswd ignore commentaires et lignes vides', () => {
	const map = lireHtpasswd('# commentaire\n\nun@alpha.example:$2y$10$abc\ndeux@beta.example:$2y$10$def\n');
	assert.deepEqual([...map.entries()], [
		['un@alpha.example', '$2y$10$abc'],
		['deux@beta.example', '$2y$10$def'],
	]);
});

test('planifier : nouveaux, gardés, retirés, réinitialisés par client', () => {
	const comptes = comptesDepuisInvites(clients, of, 'linagora.com');
	const existants = new Map([['deux@beta.example', 'h2'], ['parti@alpha.example', 'h3']]);
	const plan = planifier(comptes, existants);
	assert.deepEqual(plan.aCreer.map((c) => c.identifiant), ['un@alpha.example']);
	assert.deepEqual(plan.aGarder.map((c) => c.identifiant), ['deux@beta.example']);
	assert.deepEqual(plan.retires, ['parti@alpha.example']);
	assert.deepEqual(planifier(comptes, existants, ['beta']).aCreer.map((c) => c.identifiant), ['un@alpha.example', 'deux@beta.example']);
});

test('htpasswd et tableNginx : triés, une ligne par compte', () => {
	assert.equal(htpasswd(new Map([['b@x.example', 'h2'], ['a@x.example', 'h1']])), 'a@x.example:h1\nb@x.example:h2\n');
	assert.equal(
		tableNginx([{ client: 'beta', identifiant: 'b@x.example' }, { client: 'alpha', identifiant: 'a@x.example' }]),
		'"a@x.example" alpha;\n"b@x.example" beta;\n'
	);
});

test('nouveauMotDePasse : 20 caractères, différents à chaque appel', () => {
	const a = nouveauMotDePasse();
	assert.match(a, /^[A-Za-z0-9_-]{20}$/);
	assert.notEqual(a, nouveauMotDePasse());
});
