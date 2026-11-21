import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sansDiaposHorsInterne } from './audience.mjs';

test('les diapos ne sortent que dans le build interne', () => {
	const data = { title: 'Mail', diapos: [{ id: 'mail' }] };
	assert.deepEqual(sansDiaposHorsInterne(data, 'public'), { title: 'Mail' });
	assert.equal(sansDiaposHorsInterne(data, 'interne'), data);
	const sans = { title: 'Drive' };
	assert.equal(sansDiaposHorsInterne(sans, 'public'), sans);
});
