import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureClip, cursorPath, easeInOutCubic, moveDuration, zoomFor } from '../lib/geometry.mjs';

const ecran = { width: 1920, height: 1080 };

test('easeInOutCubic part de 0, passe par 0,5 et arrive à 1', () => {
	assert.equal(easeInOutCubic(0), 0);
	assert.equal(easeInOutCubic(0.5), 0.5);
	assert.equal(easeInOutCubic(1), 1);
});

test('cursorPath finit exactement sur la cible', () => {
	const path = cursorPath({ x: 0, y: 0 }, { x: 100, y: 50 }, 10);
	assert.equal(path.length, 10);
	assert.deepEqual(path.at(-1), { x: 100, y: 50 });
	assert.ok(path[0].x < 10);
});

test('moveDuration est bornée entre 350 et 1200 ms', () => {
	assert.equal(moveDuration({ x: 0, y: 0 }, { x: 1, y: 0 }), 350);
	assert.equal(moveDuration({ x: 0, y: 0 }, { x: 5000, y: 0 }), 1200);
});

test('captureClip agrandit au minimum, centre sur la cible et reste dans l’écran', () => {
	const clip = captureClip({ x: 1880, y: 10, width: 30, height: 20 }, { marge: 24, ecran, min: { width: 640, height: 360 } });
	assert.deepEqual(clip, { x: 1280, y: 0, width: 640, height: 360 });
});

test('captureClip garde une grande zone telle quelle avec sa marge', () => {
	const clip = captureClip({ x: 400, y: 300, width: 800, height: 400 }, { marge: 20, ecran, min: { width: 640, height: 360 } });
	assert.deepEqual(clip, { x: 380, y: 280, width: 840, height: 440 });
});

test('zoomFor : petit élément au centre → zoom maximal 1,6 centré', () => {
	const z = zoomFor({ x: 940, y: 520, width: 40, height: 40 }, ecran);
	assert.equal(z.scale, 1.6);
	assert.deepEqual([z.x, z.y], [-576, -324]);
});

test('zoomFor ne montre jamais le bord : élément dans un coin → translation bornée', () => {
	const z = zoomFor({ x: 0, y: 0, width: 40, height: 40 }, ecran);
	assert.deepEqual([z.x, z.y], [0, 0]);
});

test('zoomFor : grand élément → pas de zoom', () => {
	assert.equal(zoomFor({ x: 0, y: 0, width: 1500, height: 900 }, ecran).scale, 1);
});
