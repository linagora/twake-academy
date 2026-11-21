import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construirePresentation, lirePages } from './presentation.mjs';
import { verifierPptx } from '../src/lib/presentation/verifier.mjs';

test('présentation complète en français : valide, sans repli', async () => {
	const { octets, replis } = await construirePresentation({ langue: 'fr' });
	const v = await verifierPptx(octets);
	assert.deepEqual(v.problemes, []);
	assert.deepEqual(replis, []);
	assert.equal(v.diapos.length, 6);
	assert.match(v.diapos[0].texte, /La suite collaborative\nsouveraine/);
	assert.match(v.diapos[2].texte, /Twake Mail, la première messagerie universelle basée sur JMAP/);
	assert.match(v.diapos[3].texte, /60 000\+/);
	assert.match(v.diapos[5].texte, /Twake IAM/);
});

test('présentation complète en anglais : Drive repris en français et signalé', async () => {
	const { octets, replis } = await construirePresentation({ langue: 'en' });
	const v = await verifierPptx(octets);
	assert.deepEqual(v.problemes, []);
	assert.deepEqual(replis, ['modules/drive']);
	assert.match(v.diapos[0].texte, /The sovereign\ncollaborative suite/);
	assert.match(v.diapos[5].notes, /proxy\/broker/);
});

test('sélection d’une partie : intercalaire numéroté 01', async () => {
	const v = await verifierPptx((await construirePresentation({ langue: 'fr', parties: ['architecture'] })).octets);
	assert.equal(v.diapos.length, 3);
	assert.match(v.diapos[1].texte, /^01$/m);
});

test('les pages avec des diapos sont lues et validées', async () => {
	const pages = await lirePages();
	assert.deepEqual([...pages.keys()].sort(), ['en/index', 'en/modules/mail', 'en/technologie/twake-iam', 'fr/index', 'fr/modules/drive', 'fr/modules/mail', 'fr/technologie/twake-iam']);
});
