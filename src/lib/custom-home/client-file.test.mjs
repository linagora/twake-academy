import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clientFile } from './client-file.mjs';

test('la résolution des fichiers reste limitée au dossier client', (t) => {
	const root = mkdtempSync(join(tmpdir(), 'twake-client-file-'));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const client = join(root, 'client');
	mkdirSync(client);
	writeFileSync(join(client, 'homepage.html'), '<p>Bonjour</p>');
	writeFileSync(join(root, 'other.html'), '<p>Autre client</p>');
	symlinkSync(join(root, 'other.html'), join(client, 'outside.html'));
	symlinkSync(client, join(root, 'client-link'));
	assert.equal(clientFile(client, 'homepage.html', ['.html']), realpathSync(join(client, 'homepage.html')));
	assert.throws(() => clientFile(join(root, 'client-link'), 'homepage.html', ['.html']));
	for (const name of ['../other.html', '/tmp/other.html', 'outside.html', 'missing.html', 'homepage.css', 'x\\y.html', './homepage.html']) {
		assert.throws(() => clientFile(client, name, ['.html']), undefined, name);
	}
});
