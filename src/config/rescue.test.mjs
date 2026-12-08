import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { pageRescue } from './rescue.mjs';

test('les rubriques retirées ne sont pas publiées, dans les deux langues', () => {
	for (const langue of ['fr', 'en']) {
		for (const chemin of ['deployer', 'deployer/ecs', 'nouveautes', 'avant-vente', 'projets', 'contribuer', 'technologie', 'securite', 'administration', 'administration/utilisateurs-equipes', 'modules/bigbluebutton', 'modules/bigbluebutton/test']) {
			assert.equal(pageRescue(`${langue}/${chemin}`), false, `${langue}/${chemin}`);
		}
	}
});

test('les guides utiles et les modules restent publiables', () => {
	for (const chemin of ['guides/salon-crise', 'guides/assistance', 'modules/mail', 'modules/space/roles-et-droits']) {
		assert.equal(pageRescue(`fr/${chemin}`), true, chemin);
	}
});
