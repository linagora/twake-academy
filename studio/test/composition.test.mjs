import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildComposition } from '../lib/composition.mjs';
import { buildTimeline } from '../lib/timeline.mjs';

const timeline = buildTimeline({
	reperes: { etapes: [{ id: 'a', numero: 1, titre: 'Ouvrez <les> paramètres', voix: 'x', debut: 0.2, fin: 2.5, cible: { x: 940, y: 520, width: 40, height: 40 } }] },
	dureeRush: 3,
	voix: { a: { fichier: 'voix-a.wav', duree: 1.5 } },
});
const html = buildComposition({ timeline, ecran: { width: 1920, height: 1080 }, titre: 'Activer un message d’absence', module: { nom: 'Twake Mail', couleur: '#e2001a' }, adresse: 'academy.example/fr/modules/mail/message-absence/', locale: 'fr' });

test('racine, durée totale et blocs datés', () => {
	assert.match(html, /data-composition-id="root"[^>]*data-duration="9"/);
	assert.match(html, /id="intro" class="clip[^"]*"[^>]*data-start="0" data-duration="3"/);
	assert.match(html, /<video id="rush" src="assets\/rush\.mp4" data-start="3" data-duration="3"/);
	assert.match(html, /id="fin" class="clip[^"]*"[^>]*data-start="6" data-duration="3"/);
});

test('titre d’étape échappé et daté, voix datée', () => {
	assert.match(html, /id="titre-a" class="clip titre" data-start="3.2" data-duration="2.3"/);
	assert.ok(html.includes('Ouvrez &lt;les&gt; paramètres'));
	assert.match(html, /<audio id="voix-a" src="assets\/voix-a\.wav" data-start="3.4" data-duration="1.5"/);
});

test('zoom GSAP vers la cible puis retour, chronologie enregistrée', () => {
	assert.ok(html.includes("tl.to('#zoom', { x: -576, y: -324, scale: 1.6"));
	assert.ok(html.includes("window.__timelines['root'] = tl"));
	assert.ok(!/https?:\/\/(?!academy)/.test(html), 'aucune ressource distante');
});

test('une bulle de titre par étape numérotée, couvrant tous ses gestes', () => {
	const t = buildTimeline({
		reperes: { etapes: [
			{ id: 'b', numero: 2, titre: 'Dates', debut: 2, fin: 3 },
			{ id: 'c', numero: 2, titre: 'Date de début', debut: 3, fin: 4.5 },
		] },
		dureeRush: 5,
	});
	const h = buildComposition({ timeline: t, ecran: { width: 1920, height: 1080 }, titre: 'T', module: { nom: 'M', couleur: '#000' }, adresse: 'a', locale: 'fr' });
	assert.match(h, /id="titre-b" class="clip titre" data-start="5" data-duration="2.5"/);
	assert.ok(!h.includes('id="titre-c"'));
	assert.ok(!h.includes('Date de début'));
});
