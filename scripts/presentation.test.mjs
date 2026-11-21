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

test('présentation complète en anglais : valide, sans repli (le repli est couvert par manifeste.test.mjs)', async () => {
	const { octets, replis } = await construirePresentation({ langue: 'en' });
	const v = await verifierPptx(octets);
	assert.deepEqual(v.problemes, []);
	assert.deepEqual(replis, []);
	assert.match(v.diapos[3].texte, /60,000\+/);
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
	// La liste grandit à chaque page qui reçoit ses diapos : on vérifie celles du plan, pas la liste exacte.
	for (const page of ['fr/index', 'en/index', 'fr/modules/mail', 'en/modules/mail', 'fr/modules/drive', 'en/modules/drive', 'fr/technologie/twake-iam', 'en/technologie/twake-iam']) assert.ok(pages.has(page), page);
	assert.ok([...pages.keys()].every((k) => /^(fr|en)\//.test(k)));
});

test('une page aux fins de ligne Windows (CRLF) garde ses diapos', async () => {
	const { mkdtemp, mkdir, writeFile } = await import('node:fs/promises');
	const { join } = await import('node:path');
	const { tmpdir } = await import('node:os');
	const racine = await mkdtemp(join(tmpdir(), 'academy-crlf-'));
	await mkdir(join(racine, 'src/content/docs/fr/essai'), { recursive: true });
	const page = ['---', 'title: Essai', 'diapos:', '  - id: schema', '    gabarit: fixe', '    fichier: ./schema.pptx', '---', '', 'Texte.'].join('\r\n');
	await writeFile(join(racine, 'src/content/docs/fr/essai/index.mdx'), page);
	const pages = await lirePages(racine);
	assert.deepEqual(pages.get('fr/essai')?.diapos.map((d) => d.id), ['schema']);
});
