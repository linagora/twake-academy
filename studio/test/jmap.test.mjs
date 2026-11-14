import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appelerJmap } from '../lib/jmap.mjs';

const session = { url: 'https://jmap.test/jmap', auth: 'Bearer SECRET-TOKEN-123', compte: 'A1' };

test('une erreur réseau de l’appel JMAP ne divulgue jamais le jeton', async () => {
	// Les erreurs de Playwright listent les en-têtes de la requête dans leur journal d'appel.
	const page = { request: { post: async (url, { headers }) => { throw new Error(`apiRequestContext.post: connect ECONNREFUSED\nCall log:\n  - → POST ${url}\n  - Authorization: ${headers.Authorization}`); } } };
	await assert.rejects(appelerJmap(page, session, { using: ['urn:ietf:params:jmap:core'], appels: [['VacationResponse/get', {}]] }), (e) => {
		const tout = `${e.message} ${e.stack} ${e.cause?.message ?? ''}`;
		assert.ok(!tout.includes('SECRET-TOKEN-123'), tout);
		assert.match(e.message, /ECONNREFUSED/);
		return true;
	});
});
