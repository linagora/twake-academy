import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bm25 } from '../src/bm25.mjs';
import { fusionner } from '../src/fusion.mjs';
import { devinerLangue, mots, racine } from '../src/texte.mjs';

test('mots : minuscules, sans accents, sans mots vides, racine commune', () => {
	assert.deepEqual(mots('Partager un fichier'), ['partag', 'fichi']);
	assert.deepEqual(mots('partagez les fichiers partagés'), ['partag', 'fichi', 'partag']);
	assert.equal(racine('messages'), racine('message'));
	assert.equal(racine('JMAP'.toLowerCase()), 'jmap');
});

test('mots : les mots collés par la mise en page donnent aussi leurs parties', () => {
	const resultat = mots('frugalitéJMAP');
	assert.ok(resultat.includes('jmap'));
	assert.ok(resultat.includes('frugalit'));
	assert.ok(resultat.includes(racine('frugalitejmap')));
});

test('devinerLangue : français, anglais, indécis', () => {
	assert.equal(devinerLangue('mon collègue peut-il lire mes mails pendant mes congés'), 'fr');
	assert.equal(devinerLangue('how do I share a folder with a partner?'), 'en');
	assert.equal(devinerLangue('JMAP'), null);
});

test('BM25 : le document qui contient les mots rares passe devant', () => {
	const bm25 = new Bm25(['Twake Mail et JMAP', 'Twake Drive partage de fichiers', 'Twake Chat']);
	const resultats = bm25.chercher('partager un fichier');
	assert.equal(resultats[0].numero, 1);
	assert.equal(resultats.length, 1);
	assert.deepEqual(
		bm25.chercher('Twake', { garder: (n) => n !== 0 }).map((r) => r.numero),
		[2, 1]
	);
});

test('fusion par rangs réciproques : somme des 1/(k + rang), pondérée', () => {
	const resultats = fusionner([
		[1, 2, 3],
		[3, 1],
	]);
	assert.deepEqual(
		resultats.map((r) => r.numero),
		[1, 3, 2]
	);
	assert.equal(resultats[0].score, 1 / 61 + 1 / 62);
	assert.deepEqual(resultats[1].rangs, [3, 1]);
	const ponderes = fusionner([[1], [2]], { poids: [0.5, 1] });
	assert.deepEqual(
		ponderes.map((r) => r.numero),
		[2, 1]
	);
});
