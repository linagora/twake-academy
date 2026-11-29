// Test de fuite de l'index : scripts/check-index.mjs accepte un index propre et refuse une fuite.
// Il s'appuie sur scripts/check-leaks.mjs et les sources du site : ignoré hors du dépôt complet.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { construireIndex } from '../src/extraction.mjs';
import { SITE, buildPublic, fragment } from './donnees.mjs';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const SCRIPT = fileURLToPath(new URL('../scripts/check-index.mjs', import.meta.url));
const depotComplet = existsSync(join(RACINE, 'scripts/check-leaks.mjs')) && existsSync(join(RACINE, 'node_modules/yaml'));

function verifier(index, dist) {
	const dossier = mkdtempSync(join(tmpdir(), 'mcp-index-'));
	try {
		writeFileSync(join(dossier, 'index.json'), JSON.stringify(index));
		const { PUBLIC_SITE_URL: _, ...env } = process.env;
		return spawnSync(process.execPath, [SCRIPT, dossier, dist], { encoding: 'utf8', env });
	} finally {
		rmSync(dossier, { recursive: true, force: true });
	}
}

test('check-index : index propre accepté, sentinelle, page interne ou lien interne refusés', { skip: !depotComplet && 'dépôt complet absent' }, (t) => {
	const pages = ['fr', 'en'].flatMap((langue) =>
		Array.from({ length: 10 }, (_, i) => {
			const chemin = `/${langue}/page-${i}/`;
			return { chemin, fragment: fragment(chemin, `Page ${i}`, [[2, 'section', 'Section', `Texte public numéro ${i}.`]]) };
		})
	);
	const dist = buildPublic(pages);
	t.after(() => rmSync(dist, { recursive: true, force: true }));
	const index = construireIndex(dist, { site: SITE });

	const propre = verifier(index, dist);
	assert.equal(propre.status, 0, propre.stderr);
	assert.match(propre.stdout, /témoin détecté/);

	const sentinelle = structuredClone(index);
	sentinelle.passages[0].texte += ' SENTINELLE-INTERNE-7f3a';
	const r1 = verifier(sentinelle, dist);
	assert.equal(r1.status, 1);
	assert.match(r1.stderr, /SENTINELLE-INTERNE-7f3a/);

	const lien = structuredClone(index);
	lien.pages[0].sections[0].texte += ` voir ${SITE}/fr/_tests/fuite/`;
	const r2 = verifier(lien, dist);
	assert.equal(r2.status, 1);
	assert.match(r2.stderr, /page cachée/);

	const page = structuredClone(index);
	page.pages.push({ ...page.pages[0], chemin: '/fr/_tests/fuite/', url: `${SITE}/fr/_tests/fuite/` });
	const r3 = verifier(page, dist);
	assert.equal(r3.status, 1);
	assert.match(r3.stderr, /Page de test dans l'index/);
});
