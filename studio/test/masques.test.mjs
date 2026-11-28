import { test } from 'node:test';
import assert from 'node:assert/strict';
import { masquer } from '../lib/runner.mjs';

test('masquer ignore une zone retirée de la page entre sa détection et la mesure de sa position', async () => {
	// La page des profils disparaît pendant le calcul : Playwright attendrait 30 s qu'elle revienne.
	const partie = { isVisible: async () => true, boundingBox: (o = {}) => new Promise((_, rej) => o.timeout && setTimeout(() => rej(new Error('Timeout')), o.timeout)) };
	const restee = { isVisible: async () => true, boundingBox: async () => ({ x: 1, y: 2, width: 3, height: 4 }) };
	let poses;
	const page = {
		getByRole: (role) => ({ all: async () => (role === 'region' ? [partie] : [restee]) }),
		evaluate: async (_, [boxes]) => (poses = boxes),
		frames: () => [page], // la page est son propre cadre principal
	};
	const debut = Date.now();
	await masquer(page, [{ role: 'region', name: 'Profils' }, { role: 'table', name: 'Messages' }]);
	assert.ok(Date.now() - debut < 2000, `trop long : ${Date.now() - debut} ms`);
	assert.deepEqual(poses, [{ x: 1, y: 2, width: 3, height: 4 }]);
});
