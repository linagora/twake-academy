// studio/test/recorder.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrame } from '../lib/recorder.mjs';

test('parseFrame lit le compteur d’images de ffmpeg', () => {
	assert.equal(parseFrame('frame=   12 fps=0.0 q=0.0 size=0kB time=00:00:00.40'), 12);
	assert.equal(parseFrame('Input #0, x11grab, from ":99":'), undefined);
});
