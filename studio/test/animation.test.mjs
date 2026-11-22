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

import { argumentsAssemblage, assemblage } from '../lib/animation.mjs';

const films = {
	'mail/premiers-pas': { rush: 'mail.mp4', etapes: [
		{ id: 'liste', debut: 0.5, fin: 6.5, cible: { x: 236, y: 181, width: 1684, height: 308 } },
		{ id: 'rediger', debut: 6.5, fin: 10.5, cible: { x: 16, y: 68, width: 204, height: 40 }, zoom: false },
	] },
	'chat/premiers-pas': { rush: 'chat.mp4', etapes: [{ id: 'salon', debut: 1, fin: 3 }] },
};
const plans = [
	{ id: 'ouverture', titre: 'La suite', voix: 'x', duree: 4, bulle: false },
	{ id: 'mail', titre: 'Twake Mail', voix: 'y', duree: 5, plans: [{ film: 'mail/premiers-pas', etape: 'liste' }, { film: 'mail/premiers-pas', etape: 'rediger' }] },
	{ id: 'chat', titre: 'Twake Chat', duree: 3, plans: [{ film: 'chat/premiers-pas', etape: 'salon' }] },
];

test('assemblage : scène hors plans, plans accélérés ensemble ou prolongés, sous-étapes avec la cible de leur film', () => {
	const { passages, reperes } = assemblage({ chronologie: chronologieAnimation({ etapes: plans }), etapes: plans, films, scene: 'scene.mp4' });
	assert.deepEqual(passages, [
		{ fichier: 'scene.mp4', source: [0, 4], duree: 4 },
		{ fichier: 'mail.mp4', source: [0.5, 6.5], duree: 3 }, // 10 s de plans pour 5 s : deux fois plus vite
		{ fichier: 'mail.mp4', source: [6.5, 10.5], duree: 2 },
		{ fichier: 'chat.mp4', source: [1, 3], duree: 3 }, // 2 s de plan pour 3 s : dernière image prolongée
	]);
	assert.deepEqual(reperes.map((r) => [r.id, r.numero, r.debut, r.fin, r.zoom, r.voix ?? null]), [
		['ouverture', 1, 0, 4, false, 'x'], ['mail', 2, 4, 7, true, 'y'], ['mail-2', 2, 7, 9, false, null], ['chat', 3, 9, 12, false, null],
	]);
	assert.equal(reperes[0].bulle, false);
	assert.deepEqual(reperes[1].cible, { x: 236, y: 181, width: 1684, height: 308 });
	assert.throws(() => assemblage({ chronologie: chronologieAnimation({ etapes: plans }), etapes: plans, films: { 'mail/premiers-pas': films['mail/premiers-pas'] }, scene: 's' }), /film chat\/premiers-pas absent/);
});

test('argumentsAssemblage : une entrée par passage, accéléré ou prolongé, puis mis bout à bout', () => {
	const passages = [{ fichier: 'mail.mp4', source: [0.5, 6.5], duree: 3 }, { fichier: 'chat.mp4', source: [1, 3], duree: 3 }];
	const args = argumentsAssemblage({ passages, ecran: { width: 1920, height: 1080 }, sortie: 'rush.mp4' });
	assert.deepEqual(args.filter((_, i) => args[i - 1] === '-i'), ['mail.mp4', 'chat.mp4']);
	const [a, b, concat] = args[args.indexOf('-filter_complex') + 1].split(';');
	assert.match(a, /setpts=\(PTS-STARTPTS\)\*0\.5,fps=30,trim=duration=3/);
	assert.match(b, /tpad=stop_mode=clone:stop_duration=1,/);
	assert.match(concat, /^\[v0\]\[v1\]concat=n=2/);
});

test('parseScenario : plans seulement dans une animation, { film, etape } attendus', () => {
	const base = `id: presentation/generale\nanimation: presentation/generale\ntitre: T\npage: { fr: /fr/, en: /en/ }\nservice: { fr: Présentation, en: Overview }\nnumeros: false\netapes:\n  - id: a\n    titre: A\n    bulle: false\n`;
	assert.doesNotThrow(() => parseScenario(`${base}  - id: b\n    titre: B\n    plans: [{ film: mail/premiers-pas, etape: liste }]\n`));
	assert.throws(() => parseScenario(`${base}  - id: b\n    titre: B\n    plans: [{ film: mail, etape: Liste }]\n`), (e) => {
		assert.ok(e.erreurs.includes('etapes[1].plans[0].film : « module/action » attendu'));
		assert.ok(e.erreurs.includes("etapes[1].plans[0].etape : identifiant d'étape attendu"));
		return true;
	});
	assert.throws(() => parseScenario(base.replace('numeros: false', 'numeros: non')), /numeros : true ou false attendu/);
});
