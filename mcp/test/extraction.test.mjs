import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { MOTS_MAX_PASSAGE, analyserChemin, construireIndex, decouper, extraireVideos, lireFragment, sectionComplete, sections } from '../src/extraction.mjs';
import { buildPublic, encoderFragment, fragment, htmlVideos } from './donnees.mjs';

const SITE = 'https://twake-academy.twake.app';

test('lireFragment : gzip, préfixe pagefind_dcd, JSON', () => {
	const f = fragment('/fr/a/', 'Titre', []);
	assert.deepEqual(lireFragment(encoderFragment(f)), f);
	assert.throws(() => lireFragment(gzipSync(Buffer.from('{}'))), /pagefind_dcd/);
});

test('analyserChemin : langue et module', () => {
	assert.deepEqual(analyserChemin('/fr/modules/drive/lien-securise/'), { langue: 'fr', module: 'drive' });
	assert.deepEqual(analyserChemin('/en/modules/'), { langue: 'en', module: null });
	assert.deepEqual(analyserChemin('/en/faq/'), { langue: 'en', module: null });
});

test('sections : une par titre, sans le sélecteur de langue ni le sommaire « Sur cette page »', () => {
	const f = fragment(
		'/fr/faq/',
		'Questions fréquentes',
		[
			[2, 'mail', 'Mail', ''],
			[3, 'absence', 'Comment activer un message d’absence ?', 'Dans Paramètres, ouvrez Absence.'],
			[2, 'drive', 'Drive', 'Le Drive garde vos fichiers.'],
		],
		{ avant: 'Lire en français.', sommaire: 'Sur cette page Mail. Drive. Les questions sont rangées par thème.' }
	);
	const resultat = sections(f, 'fr');
	assert.deepEqual(
		resultat.map((s) => [s.niveau, s.id, s.titre, s.texte]),
		[
			[1, null, 'Questions fréquentes', 'Les questions sont rangées par thème.'],
			[2, 'mail', 'Mail', ''],
			[3, 'absence', 'Comment activer un message d’absence ?', 'Dans Paramètres, ouvrez Absence.'],
			[2, 'drive', 'Drive', 'Le Drive garde vos fichiers.'],
		]
	);
	const page = { titre: 'Questions fréquentes', sections: resultat };
	assert.equal(sectionComplete(page, 2), 'Mail › Comment activer un message d’absence ?');
	assert.equal(sectionComplete(page, 3), 'Drive');
	assert.equal(sectionComplete(page, 0), '');
});

test('sections : le bloc « Démos vidéo » rejoint la section précédente, sans titres de vidéos ni lien de playlist', () => {
	const f = fragment('/fr/modules/agenda/', 'Twake Calendar', [
		[2, 'demos-video', 'Démos vidéo', 'Premiers pas. Synchroniser avec Outlook. Ouvrir la playlist sur YouTube. En bref : un agenda partagé.'],
		[2, 'apercu', 'Aperçu', 'Un agenda web.'],
	]);
	const resultat = sections(f, 'fr', ['Premiers pas', 'Synchroniser avec Outlook']);
	assert.deepEqual(
		resultat.map((s) => [s.id, s.texte]),
		[
			[null, 'En bref : un agenda partagé.'],
			['apercu', 'Un agenda web.'],
		]
	);
});

test('decouper : section entière, ou fenêtres qui se chevauchent', () => {
	assert.deepEqual(decouper('un deux trois'), ['un deux trois']);
	assert.deepEqual(decouper(''), []);
	const long = Array.from({ length: MOTS_MAX_PASSAGE + 100 }, (_, i) => `m${i}`).join(' ');
	const passages = decouper(long);
	assert.ok(passages.length >= 2);
	assert.ok(passages.every((p) => p.split(' ').length <= MOTS_MAX_PASSAGE));
	assert.ok(passages[1].startsWith('m140 '), 'chevauchement de 40 mots');
	assert.ok(passages.at(-1).endsWith(`m${MOTS_MAX_PASSAGE + 99}`));
});

test('extraireVideos : vidéos publiées seulement (sans A_COMPLETER), playlist, titres', () => {
	const html = htmlVideos(
		[
			{ titre: 'Premiers pas', youtube: 'hSck3SVpxJE' },
			{ titre: 'Bientôt &amp; plus', youtube: null },
		],
		'PLabc'
	);
	const { videos, titres, playlist } = extraireVideos(html);
	assert.deepEqual(videos, [{ titre: 'Premiers pas', lien: 'https://www.youtube.com/watch?v=hSck3SVpxJE' }]);
	assert.deepEqual(titres, ['Premiers pas', 'Bientôt & plus']);
	assert.equal(playlist, 'https://www.youtube.com/playlist?list=PLabc');
	assert.deepEqual(extraireVideos('<html><span data-video="0" data-title="Ailleurs" data-embed="https://www.youtube-nocookie.com/embed/x"></span></html>').videos, []);
});

test('construireIndex : pages, passages, URL absolues avec ancre, pages de test exclues', (t) => {
	const dist = buildPublic([
		{
			chemin: '/fr/modules/drive/lien-securise/',
			fragment: fragment('/fr/modules/drive/lien-securise/', 'Partager par lien', [[2, 'bon-à-savoir', 'Bon à savoir', 'Envoyez le mot de passe à part.']]),
			html: htmlVideos([{ titre: 'Partager par lien', youtube: 'abc123' }]),
		},
		{ chemin: '/en/faq/', fragment: fragment('/en/faq/', 'FAQ', [[2, 'mail', 'Mail', 'Settings.']]) },
		{ chemin: '/fr/_tests/bloc-interne/', fragment: fragment('/fr/_tests/bloc-interne/', 'Test', [[2, 'x', 'X', 'Texte de test.']]) },
	]);
	t.after(() => rmSync(dist, { recursive: true, force: true }));
	const index = construireIndex(dist, { site: `${SITE}/` });
	assert.equal(index.site, SITE);
	assert.deepEqual(
		index.pages.map((p) => [p.chemin, p.langue, p.module]),
		[
			['/en/faq/', 'en', null],
			['/fr/modules/drive/lien-securise/', 'fr', 'drive'],
		]
	);
	const page = index.pages[1];
	assert.equal(page.url, `${SITE}/fr/modules/drive/lien-securise/`);
	assert.equal(page.sections[1].url, `${SITE}/fr/modules/drive/lien-securise/#bon-%C3%A0-savoir`);
	assert.deepEqual(page.videos, [{ titre: 'Partager par lien', lien: 'https://www.youtube.com/watch?v=abc123' }]);
	assert.deepEqual(
		index.passages.map((p) => [index.pages[p.page].chemin, p.texte]),
		[
			['/en/faq/', 'Settings.'],
			['/fr/modules/drive/lien-securise/', 'Envoyez le mot de passe à part.'],
		]
	);
});
