// studio/test/timeline.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, decouperSousTitre, toVtt } from '../lib/timeline.mjs';

const reperes = {
	etapes: [
		{ id: 'a', numero: 1, titre: 'Ouvrez', voix: 'Ouvrez les paramètres.', debut: 0.2, fin: 2.5, cible: { x: 0, y: 0, width: 10, height: 10 } },
		{ id: 'b', numero: 2, titre: 'Activez', debut: 2.5, fin: 5 },
	],
};

test('décale les étapes de la durée d’ouverture et place la fin après le rush', () => {
	const t = buildTimeline({ reperes, dureeRush: 5.4, voix: { a: { fichier: 'voix-a.wav', duree: 1.8 } } });
	assert.equal(t.total, 11.4);
	assert.deepEqual(t.ecran, { debut: 3, duree: 5.4 });
	assert.deepEqual(t.fin, { debut: 8.4, duree: 3 });
	assert.deepEqual([t.etapes[0].debut, t.etapes[0].fin], [3.2, 5.5]);
	assert.deepEqual(t.etapes[0].voix, { fichier: 'voix-a.wav', debut: 3.4, duree: 1.8, texte: 'Ouvrez les paramètres.' });
	assert.equal(t.etapes[1].voix, undefined);
});

test('toVtt : texte de la voix sinon titre numéroté, sans chevauchement', () => {
	const vtt = toVtt(buildTimeline({ reperes, dureeRush: 5.4, voix: { a: { fichier: 'voix-a.wav', duree: 1.8 } } }));
	assert.equal(
		vtt,
		'WEBVTT\n\n1\n00:00:03.400 --> 00:00:05.500\nOuvrez les paramètres.\n\n2\n00:00:05.500 --> 00:00:08.000\n2. Activez\n'
	);
});

test('toVtt formate les heures au-delà d’une minute', () => {
	const t = buildTimeline({ reperes: { etapes: [{ id: 'x', numero: 1, titre: 'Long', debut: 60, fin: 61.25 }] }, dureeRush: 62 });
	assert.match(toVtt(t), /00:01:03\.000 --> 00:01:04\.250/);
});

const groupe = {
	etapes: [
		{ id: 'a', numero: 1, titre: 'Ouvrez', debut: 0, fin: 2 },
		{ id: 'b', numero: 2, titre: 'Dates', debut: 2, fin: 3 },
		{ id: 'c', numero: 2, titre: 'Date de début', debut: 3, fin: 4 },
		{ id: 'd', numero: 3, titre: 'Sauvegardez', debut: 4, fin: 5 },
	],
};

test('toVtt : les gestes de la même étape prolongent son sous-titre', () => {
	const vtt = toVtt(buildTimeline({ reperes: groupe, dureeRush: 5 }));
	assert.equal(vtt, 'WEBVTT\n\n1\n00:00:03.000 --> 00:00:05.000\n1. Ouvrez\n\n2\n00:00:05.000 --> 00:00:07.000\n2. Dates\n\n3\n00:00:07.000 --> 00:00:08.000\n3. Sauvegardez\n');
});

test('decouperSousTitre : une voix longue par phrase, une phrase longue par virgule, sans couper une citation', () => {
	assert.deepEqual(decouperSousTitre('Une phrase courte.'), ['Une phrase courte.']);
	const fr = "Et tout ce contenu est accessible à n'importe quel agent IA, par MCP. Demandez à votre assistant : « Twake.ai a-t-il des applications mobiles ? » Il interroge Twake Academy, vous répond, et vous mène directement à la page de téléchargement, avec les QR codes de l'App Store et de Google Play.";
	assert.deepEqual(decouperSousTitre(fr), [
		"Et tout ce contenu est accessible à n'importe quel agent IA, par MCP.",
		'Demandez à votre assistant : « Twake.ai a-t-il des applications mobiles ? »',
		'Il interroge Twake Academy, vous répond, et vous mène directement à la page de téléchargement,',
		"avec les QR codes de l'App Store et de Google Play.",
	]);
	assert.deepEqual(decouperSousTitre('Ask your assistant: "Does Twake.ai have mobile apps?" It queries Twake Academy, answers, and takes you straight to the download page.', 60), [
		'Ask your assistant: "Does Twake.ai have mobile apps?"',
		'It queries Twake Academy, answers,',
		'and takes you straight to the download page.',
	]);
});

test('toVtt : une voix longue en plusieurs sous-titres, au prorata de leur longueur, le dernier jusqu’à la fin de l’étape', () => {
	const texte = `${'a'.repeat(59)}. ${'b'.repeat(59)}.`;
	const vtt = toVtt(buildTimeline({ reperes: { etapes: [{ id: 'p', numero: 1, titre: 'P', voix: texte, debut: 0, fin: 5 }] }, dureeRush: 5, voix: { p: { fichier: 'voix-p.wav', duree: 4 } } }));
	assert.equal(vtt, `WEBVTT\n\n1\n00:00:03.200 --> 00:00:05.200\n${'a'.repeat(59)}.\n\n2\n00:00:05.200 --> 00:00:08.000\n${'b'.repeat(59)}.\n`);
});

test('toVtt : les plans d’une étape d’animation prolongent sa voix ; un carton sans voix n’a pas de sous-titre', () => {
	const animation = {
		etapes: [
			{ id: 'site', numero: 1, titre: 'Le site', voix: 'Vous y trouvez tout.', debut: 0, fin: 2, bulle: false },
			{ id: 'site-2', numero: 1, titre: 'Le site', debut: 2, fin: 4, bulle: false },
			{ id: 'fin', numero: 2, titre: 'Twake Academy', debut: 4, fin: 6, bulle: false },
		],
	};
	const vtt = toVtt(buildTimeline({ reperes: animation, dureeRush: 6, voix: { site: { fichier: 'voix-site.wav', duree: 3 } } }));
	assert.equal(vtt, 'WEBVTT\n\n1\n00:00:03.200 --> 00:00:07.000\nVous y trouvez tout.\n');
});
