import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comptesDepuisInvites, controlerFichiersInvites, controlerRetraits, htpasswd, lireHtpasswd, lireTableNginx, nouveauMotDePasse, planifier, tableNginx } from './comptes.mjs';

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
	assert.throws(essai([{ nom: 'A', email: 'pas une adresse' }]), /clients\/alpha\/invites\.local\.yml, personne n° 1 : adresse invalide/);
	assert.throws(essai([{ nom: 'B', email: 'b@LINAGORA.com' }]), /domaine collaborateurs/);
	assert.throws(
		() => comptesDepuisInvites(clients, (id) => [{ nom: `P${id}`, email: 'meme@x.example' }], 'linagora.com'),
		/personne n° 1 : adresse déjà utilisée chez alpha/
	);
});

test('les messages ne contiennent jamais ni adresse ni nom', () => {
	const cas = [
		[{ nom: 'Prénom Secret', email: 'b@linagora.com' }],
		[{ nom: 'Prénom Secret', email: 'pas une adresse' }],
		[{ nom: 'Prénom Secret', email: `${'a'.repeat(210)}@x.example` }],
	];
	for (const liste of cas) {
		assert.throws(
			() => comptesDepuisInvites([{ id: 'alpha' }], () => liste, 'linagora.com'),
			(error) => /personne n° 1/.test(error.message) && !/Secret|@/.test(error.message)
		);
	}
});

test('comptesDepuisInvites refuse un identifiant de plus de 200 caractères, accepte 200', () => {
	const email = (n) => `${'a'.repeat(n - '@x.example'.length)}@x.example`;
	const essai = (n) => () => comptesDepuisInvites([{ id: 'alpha' }], () => [{ nom: 'A', email: email(n) }], 'linagora.com');
	assert.throws(essai(201), /plus de 200 caractères/);
	assert.doesNotThrow(essai(200));
});

test('lireTableNginx : lignes « "identifiant" client; », autres lignes ignorées', () => {
	const table = lireTableNginx('# note\n"un@alpha.example" alpha;\n"deux@beta.example" beta;\n');
	assert.deepEqual([...table.entries()], [['un@alpha.example', 'alpha'], ['deux@beta.example', 'beta']]);
	assert.equal(lireTableNginx(undefined).size, 0);
});

test('controlerFichiersInvites refuse un client qui a des comptes sans fichier d’invités', () => {
	const table = lireTableNginx('"un@alpha.example" alpha;\n"deux@alpha.example" alpha;\n"x@beta.example" beta;\n');
	assert.throws(
		() => controlerFichiersInvites(clients, table, (id) => id === 'beta'),
		/clients\/alpha\/invites\.local\.yml absent alors que 2 compte\(s\) de alpha existent dans OpenBao : lancez depuis la copie/
	);
	assert.doesNotThrow(() => controlerFichiersInvites(clients, table, () => true));
	assert.doesNotThrow(() => controlerFichiersInvites(clients, new Map(), () => false));
});

test('controlerRetraits exige --retirer quand des comptes sont retirés', () => {
	const plan = { retires: ['a@x.example', 'b@x.example'] };
	assert.throws(() => controlerRetraits(plan, false), /^Error: 2 compte\(s\) à retirer .* relancez avec --retirer pour confirmer\.$/);
	assert.doesNotThrow(() => controlerRetraits(plan, true));
	assert.doesNotThrow(() => controlerRetraits({ retires: [] }, false));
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
