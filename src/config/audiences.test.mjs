import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { audiencesOf, blockAudience, buildKind, clientIdOf, currentBuild, isVisible } from './audiences.mjs';

const SAVED = { KB_AUDIENCE: process.env.KB_AUDIENCE, KB_CLIENT: process.env.KB_CLIENT };
afterEach(() => {
	for (const [key, value] of Object.entries(SAVED)) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
});
const env = (vars) => {
	delete process.env.KB_AUDIENCE;
	delete process.env.KB_CLIENT;
	Object.assign(process.env, vars);
};

test('currentBuild : KB_CLIENT donne le build client:<id>', () => {
	env({ KB_CLIENT: 'docaposte' });
	assert.equal(currentBuild(), 'client:docaposte');
});

test('currentBuild : KB_CLIENT et KB_AUDIENCE ensemble sont refusés', () => {
	env({ KB_CLIENT: 'docaposte', KB_AUDIENCE: 'public' });
	assert.throws(() => currentBuild(), /ne se combinent pas/);
});

test('currentBuild : KB_CLIENT invalide refusé', () => {
	env({ KB_CLIENT: '../docaposte' });
	assert.throws(() => currentBuild(), /KB_CLIENT/);
});

test('currentBuild : sans variable, build interne (développement)', () => {
	env({});
	assert.equal(currentBuild(), 'interne');
});

test('un build client publie le public et son contenu, rien d’autre', () => {
	assert.deepEqual(audiencesOf('client:docaposte'), ['public', 'client:docaposte']);
	assert.equal(isVisible('public', 'client:docaposte'), true);
	assert.equal(isVisible('client:docaposte', 'client:docaposte'), true);
	assert.equal(isVisible('client:mauritius-telecom', 'client:docaposte'), false);
	assert.equal(isVisible('interne', 'client:docaposte'), false);
});

test('public et interne ne publient aucun contenu client', () => {
	assert.equal(isVisible('client:docaposte', 'public'), false);
	assert.equal(isVisible('client:docaposte', 'interne'), false);
	assert.equal(isVisible('interne', 'interne'), true);
});

test('clientIdOf, buildKind, blockAudience', () => {
	assert.equal(clientIdOf('client:mauritius-telecom'), 'mauritius-telecom');
	assert.equal(clientIdOf('interne'), undefined);
	assert.equal(buildKind('client:docaposte'), 'client');
	assert.equal(buildKind('public'), 'public');
	assert.equal(blockAudience('Interne'), 'interne');
	assert.equal(blockAudience('Client', 'docaposte'), 'client:docaposte');
});

test('audiencesOf refuse un build inconnu', () => {
	assert.throws(() => audiencesOf('partenaires'), /Build inconnu/);
});
