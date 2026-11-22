// studio/test/animation.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAnimation, chronologieAnimation } from '../lib/animation.mjs';
import { parseScenario } from '../lib/scenario.mjs';

const etapes = [
	{ id: 'a', titre: 'Un', voix: 'Première phrase.', duree: 2 },
	{ id: 'b', titre: 'Deux', duree: 3 },
	{ id: 'c', titre: 'Deux, suite', duree: 1, suite: true },
];

test('chronologieAnimation : étapes bout à bout, au moins la voix plus 0,6 s', () => {
	const r = chronologieAnimation({ etapes, voix: { a: { fichier: 'voix-a.wav', duree: 4.25 } } });
	assert.deepEqual(r.map((e) => [e.id, e.numero, e.debut, e.fin]), [['a', 1, 0, 4.85], ['b', 2, 4.85, 7.85], ['c', 2, 7.85, 8.85]]);
	assert.equal(r[0].voix, 'Première phrase.');
	assert.ok(r.every((e) => e.zoom === false));
});

test('buildAnimation remplace la langue, la durée et les temps des étapes', () => {
	const modele = '<html lang="{{LANGUE}}"><div data-duration="{{DUREE}}"></div><script>const T = {{ETAPES}};</script></html>';
	const html = buildAnimation({ modele, locale: 'en', etapes: chronologieAnimation({ etapes }) });
	assert.equal(html, '<html lang="en"><div data-duration="6"></div><script>const T = {"a":{"debut":0,"fin":2},"b":{"debut":2,"fin":5},"c":{"debut":5,"fin":6}};</script></html>');
});

test('buildAnimation refuse un modèle sans jeton ou avec un jeton inconnu', () => {
	const r = chronologieAnimation({ etapes });
	assert.throws(() => buildAnimation({ modele: '{{LANGUE}} {{DUREE}}', locale: 'fr', etapes: r }), /jeton absent \{\{ETAPES\}\}/);
	assert.throws(() => buildAnimation({ modele: '{{LANGUE}} {{DUREE}} {{ETAPES}} {{TITRE}}', locale: 'fr', etapes: r }), /jeton inconnu \{\{TITRE\}\}/);
});

const anime = `
id: essai/anime
animation: essai/anime
titre: { fr: Titre, en: Title }
page: { fr: /fr/essai/, en: /en/essai/ }
etapes:
  - id: un
    titre: { fr: Un, en: One }
    voix: { fr: Bonjour, en: Hello }
    duree: 4
`;

test('scénario d’animation : ni url, ni geste, ni remise en état', () => {
	const s = parseScenario(anime);
	assert.equal(s.animation, 'essai/anime');
	assert.deepEqual(s.remise_en_etat, []);
	assert.equal(s.etapes[0].duree, 4);
});

test('scénario d’animation : geste, url ou remise en état refusés', () => {
	assert.throws(() => parseScenario(anime.replace('    duree: 4', '    action: cliquer')), /etapes\[0\]\.action : pas de geste/);
	assert.throws(() => parseScenario(`${anime}url: https://exemple.test/\n`), /ni url/);
	assert.throws(() => parseScenario(`${anime}remise_en_etat: []\n`), /ni url, ni preparation, ni remise_en_etat/);
	assert.throws(() => parseScenario(anime.replace('animation: essai/anime', 'animation: ../x')), /animation : « module\/action »/);
});
