import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { metadataProblems, scanImages } from './check-images.mjs';

test('metadataProblems liste les blocs présents', () => {
	assert.deepEqual(metadataProblems({}), []);
	assert.deepEqual(metadataProblems({ exif: Buffer.from('x'), icc: Buffer.from('y') }), ['EXIF']);
	assert.deepEqual(metadataProblems({ xmp: Buffer.from('x'), iptc: Buffer.from('y') }), ['XMP', 'IPTC']);
});

test('scanImages trouve une image avec EXIF et ignore une image propre', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-images-'));
	const pixel = { create: { width: 4, height: 4, channels: 3, background: '#fff' } };
	await writeFile(join(dir, 'propre.png'), await sharp(pixel).png().toBuffer());
	await writeFile(join(dir, 'exif.jpg'), await sharp(pixel).jpeg().withExif({ IFD0: { Artist: 'test' } }).toBuffer());
	const found = await scanImages([dir]);
	assert.deepEqual(found.map((f) => [f.file.endsWith('exif.jpg'), f.problems]), [[true, ['EXIF']]]);
});
