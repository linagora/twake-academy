import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { dimensionsImage, ajuster } from './images.mjs';

const creer = (largeur, hauteur) => sharp({ create: { width: largeur, height: hauteur, channels: 3, background: '#cd143b' } });

test('PNG : dimensions lues dans l’en-tête', async () => {
	const octets = new Uint8Array(await creer(300, 100).png().toBuffer());
	assert.deepEqual(dimensionsImage(octets), { largeur: 300, hauteur: 100, extension: 'png', type: 'image/png' });
});

test('JPEG progressif avec EXIF : dimensions lues après les segments APP', async () => {
	const octets = new Uint8Array(await creer(200, 400).withMetadata({ exif: { IFD0: { Copyright: 'LINAGORA' } } }).jpeg({ progressive: true }).toBuffer());
	assert.deepEqual(dimensionsImage(octets), { largeur: 200, hauteur: 400, extension: 'jpg', type: 'image/jpeg' });
});

test('format non pris en charge', () => {
	assert.throws(() => dimensionsImage(new TextEncoder().encode('GIF89a......')), /PNG ou JPEG attendu/);
});

test('ajuster : image entière dans le cadre, centrée', () => {
	assert.deepEqual(ajuster({ x: 0, y: 0, cx: 1000, cy: 1000 }, { largeur: 200, hauteur: 100 }), { x: 0, y: 250, cx: 1000, cy: 500 });
	assert.deepEqual(ajuster({ x: 10, y: 20, cx: 1000, cy: 500 }, { largeur: 100, hauteur: 100 }), { x: 260, y: 20, cx: 500, cy: 500 });
});
