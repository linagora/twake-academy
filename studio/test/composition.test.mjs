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

test('ouverture : marque Twake.ai Academy, service en grand, aperçu animé de la fonctionnalité', () => {
	const h = buildComposition({ timeline, ecran: { width: 1920, height: 1080 }, titre: 'Activer un message d’absence', module: { nom: 'Twake Mail', couleur: '#1971C2' }, adresse: 'a', locale: 'fr', apercu: 'apercu.png' });
	const intro = h.slice(h.indexOf('id="intro"'), h.indexOf('</section>'));
	assert.match(intro, /<img src="assets\/twake-logo\.png" alt="Twake AI"><span class="academy">Academy<\/span>/);
	assert.match(intro, /<p class="service">Twake Mail<\/p>/);
	assert.match(intro, /<img id="apercu" src="assets\/apercu\.png" alt="">/);
	assert.ok(h.includes("tl.from('#apercu'"));
	const fin = h.slice(h.indexOf('id="fin"'));
	assert.match(fin, /<span class="academy">Academy<\/span>/);
});

test('sans aperçu, pas d’image d’aperçu', () => {
	assert.ok(!html.includes('id="apercu"'));
});

test('zoom: false : le geste reste en plan fixe', () => {
	const t = buildTimeline({
		reperes: { etapes: [
			{ id: 'a', numero: 1, titre: 'Clic', debut: 0, fin: 2, cible: { x: 940, y: 520, width: 40, height: 40 } },
			{ id: 'b', numero: 2, titre: 'Saisie', debut: 2, fin: 4, cible: { x: 100, y: 100, width: 40, height: 40 }, zoom: false },
		] },
		dureeRush: 4,
	});
	const h = buildComposition({ timeline: t, ecran: { width: 1920, height: 1080 }, titre: 'T', module: { nom: 'M', couleur: '#000' }, adresse: 'a', locale: 'fr' });
	assert.equal((h.match(/tl\.to\('#zoom', \{ x: -576/g) ?? []).length, 1);
	assert.equal((h.match(/tl\.to\('#zoom'/g) ?? []).length, 2); // un aller et un retour, pour le seul clic
});

test('ouverture : service sans pastille, fonctionnalité centrée sous l’aperçu', () => {
	const h = buildComposition({ timeline, ecran: { width: 1920, height: 1080 }, titre: 'Activer', module: { nom: 'Twake Mail', couleur: '#1971C2' }, adresse: 'a', locale: 'fr', apercu: 'apercu.png' });
	assert.ok(!h.includes('.service::before'));
	assert.match(h, /<h1 class="fonction">Activer<\/h1>/);
	assert.match(h, /\.fonction \{[^}]*left: 0; right: 0;[^}]*text-align: center/);
});

test('Academy en gras (Inter Tight 700, police locale)', () => {
	assert.match(html, /@font-face \{ font-family: 'Inter Tight'; src: url\(assets\/inter-tight-700\.woff2\); font-weight: 700; \}/);
	assert.match(html, /\.academy \{[^}]*font: 700 /);
});

test('cible dans le bas de l’écran : la bulle de titre passe en haut, pour ne pas la cacher', () => {
	const t = buildTimeline({
		reperes: { etapes: [
			{ id: 'haut', numero: 1, titre: 'Haut', debut: 0, fin: 2, cible: { x: 900, y: 300, width: 100, height: 30 } },
			{ id: 'bas', numero: 2, titre: 'Bas', debut: 2, fin: 4, cible: { x: 140, y: 990, width: 200, height: 20 } },
		] },
		dureeRush: 5,
	});
	const h = buildComposition({ timeline: t, ecran: { width: 1920, height: 1080 }, titre: 'T', module: { nom: 'M', couleur: '#000' }, adresse: 'a', locale: 'fr' });
	assert.match(h, /id="titre-haut" class="clip titre"/);
	assert.match(h, /id="titre-bas" class="clip titre en-haut"/);
	assert.match(h, /\.titre\.en-haut \{[^}]*inset: 56px auto auto 56px/);
});

test('numeros: false et bulle: false : titres sans numéro, aucune bulle sur un carton', () => {
	const t = buildTimeline({
		reperes: { etapes: [
			{ id: 'ouverture', numero: 1, titre: 'La suite', debut: 0, fin: 3, bulle: false },
			{ id: 'mail', numero: 2, titre: 'Twake Mail', debut: 3, fin: 5 },
			{ id: 'mail-2', numero: 2, titre: 'Twake Mail', debut: 5, fin: 7 },
		] },
		dureeRush: 7,
	});
	const h = buildComposition({ timeline: t, ecran: { width: 1920, height: 1080 }, titre: 'T', module: { nom: 'Présentation générale' }, adresse: 'a', locale: 'fr', numeros: false });
	assert.ok(!h.includes('id="titre-ouverture"'));
	assert.match(h, /id="titre-mail" class="clip titre" data-start="6" data-duration="4" data-track-index="2"><span>Twake Mail<\/span>/);
	assert.match(h, /<p class="service">Présentation générale<\/p>/);
});
