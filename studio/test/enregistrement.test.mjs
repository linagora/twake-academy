// studio/test/enregistrement.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { argumentsFfmpeg, chronologieEnregistrement, placement, versEcran } from '../lib/enregistrement.mjs';
import { localiser, parseScenario } from '../lib/scenario.mjs';

const ecran = { width: 1920, height: 1080 };
const cadre = [540, 100, 2520, 1660];

test('placement : le cadre garde ses proportions, centré dans l\'écran ; versEcran y reporte une cible', () => {
	const p = placement(cadre, ecran);
	assert.deepEqual([p.largeur, p.hauteur, p.dx, p.dy], [1640, 1080, 140, 0]);
	assert.deepEqual(versEcran([540, 100, 2520, 1660], p), { x: 140, y: 0, width: 1640, height: 1080 });
	assert.deepEqual(versEcran([1800, 930, 1260, 830], p), { x: 960, y: 540, width: 820, height: 540 });
});

const etapes = [
	{ id: 'a', titre: 'Un', voix: 'Phrase.', duree: 2, source: [10, 30], efface: true },
	{ id: 'b', titre: 'Deux', duree: 4, source: [30, 31], cible: { rect: [600, 900, 1000, 500] } },
	{ id: 'c', titre: 'Trois', duree: 3, fige: 50 },
];

test('chronologieEnregistrement : la voix fixe la durée, la cible passe dans l\'écran du film', () => {
	const r = chronologieEnregistrement({ etapes, voix: { a: { fichier: 'voix-a.wav', duree: 4.4 } }, cadre, ecran });
	assert.deepEqual(r.map((e) => [e.id, e.debut, e.fin, e.zoom]), [['a', 0, 5, false], ['b', 5, 9, true], ['c', 9, 12, false]]);
	assert.deepEqual(r[1].cible, { x: 179, y: 520, width: 651, height: 325 });
	assert.equal(r[0].efface, true);
	assert.equal(r[2].fige, 50);
});

test('argumentsFfmpeg : passage accéléré, prolongé ou figé, masques recalés sur le passage, texte clair effacé', () => {
	const r = chronologieEnregistrement({ etapes, cadre, ecran });
	const masques = [{ rect: [2385, 1670, 420, 68] }, { de: 29, a: 40, rect: [790, 976, 420, 44] }];
	const args = argumentsFfmpeg({ fichier: 'f.mov', etapes: r, cadre, masques, ecran, sortie: 'rush.mp4' });
	assert.deepEqual(args.filter((_, i) => args[i - 1] === '-ss'), ['10', '30', '50']);
	const [a, b, c] = args[args.indexOf('-filter_complex') + 1].split(';');
	assert.match(a, /setpts=\(PTS-STARTPTS\)\*0\.1,/); // 20 s ramenées à 2 s
	assert.match(a, /lutrgb=r='if\(gt\(val\\,160\)\\,255\\,val\*0\.45\)'/);
	assert.match(a, /drawbox=x=2385:y=1670:w=420:h=68:color=white:t=fill,/); // masque sans temps : tout le passage
	assert.match(a, /drawbox=x=790:y=976:w=420:h=44:color=white:t=fill:enable='between\(t,19,30\)'/);
	assert.match(b, /tpad=stop_mode=clone:stop_duration=3,/); // 1 s montrée, puis 3 s sur la dernière image
	assert.match(b, /enable='between\(t,-1,10\)'/); // masque commencé avant le passage
	assert.doesNotMatch(b, /lutrgb/);
	assert.match(c, /tpad=stop_mode=clone:stop_duration=3,/);
	assert.match(c, /crop=2520:1660:540:100,scale=1640:1080:flags=lanczos,pad=1920:1080:140:0:white/);
	assert.ok(args.at(-1) === 'rush.mp4' && args.includes('[v]'));
});

const enregistre = `
id: essai/enregistre
enregistrement:
  fichier: { fr: Essai_FR.mov, en: Essai_EN.mov }
  cadre: [0, 0, 1920, 1080]
  masques:
    fr: [{ de: 1, a: 2, rect: [0, 0, 10, 10] }]
    en: []
titre: { fr: Titre, en: Title }
page: { fr: /fr/essai/, en: /en/essai/ }
etapes:
  - id: un
    titre: { fr: Un, en: One }
    source: { fr: [0, 5], en: [1, 6] }
  - id: deux
    titre: { fr: Deux, en: Two }
    fige: 7
    cible: { rect: [10, 10, 100, 100] }
`;

test('parseScenario accepte un enregistrement : ni url ni remise en état, passages par langue', () => {
	const s = localiser(parseScenario(enregistre), 'en');
	assert.equal(s.enregistrement.fichier, 'Essai_EN.mov');
	assert.deepEqual(s.enregistrement.masques, []);
	assert.deepEqual(s.etapes[0].source, [1, 6]);
	assert.equal(s.etapes[1].fige, 7);
});

test('parseScenario refuse un enregistrement mal formé', () => {
	const mauvais = enregistre
		.replace('Essai_FR.mov', 'dossier/Essai_FR.mov')
		.replace('cadre: [0, 0, 1920, 1080]', 'cadre: [0, 0, 1920]')
		.replace('source: { fr: [0, 5], en: [1, 6] }', 'source: { fr: [5, 0], en: [1, 6] }\n    fige: 3')
		.replace('    fige: 7\n', '');
	assert.throws(() => parseScenario(mauvais), (e) => {
		assert.ok(e.erreurs.includes('enregistrement.fichier.fr : nom de fichier vidéo attendu (sans dossier)'));
		assert.ok(e.erreurs.includes('enregistrement.cadre : [x, y, largeur, hauteur] attendu'));
		assert.ok(e.erreurs.includes('etapes[0] : source [début, fin] ou fige (une seconde) attendu'));
		assert.ok(e.erreurs.includes('etapes[1] : source [début, fin] ou fige (une seconde) attendu'));
		return true;
	});
	assert.throws(() => parseScenario(`${enregistre}url: https://exemple.fr\n`), /enregistrement : ni url, ni preparation, ni remise_en_etat/);
	assert.throws(() => parseScenario(enregistre.replace('    fige: 7', '    fige: 7\n    action: cliquer')), /pas de geste dans une animation ni dans un enregistrement/);
});
