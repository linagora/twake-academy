import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { startXvfb, stopProcess } from '../../lib/display.mjs';
import { openBrowser } from '../../lib/browser.mjs';
import { OVERLAY_SCRIPT } from '../../lib/overlay.mjs';
import { parseScenario } from '../../lib/scenario.mjs';
import { RemiseEnEtatError, runScenario } from '../../lib/runner.mjs';

const fixtures = join(import.meta.dirname, '..', 'fixtures');
const url = pathToFileURL(join(fixtures, 'app.html')).href;
let xvfb;
before(async () => (xvfb = await startXvfb({ display: ':98' })));
after(async () => stopProcess(xvfb));

async function ouvrir() {
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	return openBrowser({ url, mode: 'tournage', display: ':98', profileDir, initScript: OVERLAY_SCRIPT });
}
const scenario = async () => parseScenario(await readFile(join(fixtures, 'scenario.yml'), 'utf8'));
const silence = () => {};

test('captures : fichiers PNG recadrés, masques appliqués, remise en état faite', async () => {
	const { context, page } = await ouvrir();
	const captureDir = await mkdtemp(join(tmpdir(), 'kb-captures-'));
	try {
		const reperes = await runScenario({ page, scenario: await scenario(), locale: 'fr', mode: 'captures', captureDir, timeout: 2000, log: silence });
		assert.deepEqual(reperes.etapes.map((e) => e.id), ['ouvrir', 'activer', 'message', 'enregistrer']);
		const meta = await sharp(join(captureDir, '01-ouvrir.png')).metadata();
		assert.ok(meta.width >= 640 && meta.height >= 360);
		await sharp(join(captureDir, '02-enregistrer.png')).metadata();
		assert.equal(await page.evaluate(() => document.body.dataset.enregistre), 'true');
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui');
		assert.equal(await page.locator('#kb-layer .kb-mask').count(), 1); // « Inexistant » ignoré sans erreur
		assert.equal(await page.locator('#kb-layer .kb-highlight').count(), 0); // encadré retiré après capture
	} finally {
		await context.close();
	}
});

test('une cible introuvable fait échouer le scénario, mais la remise en état s’exécute', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes[2].cible.name = 'Champ absent';
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), /Champ absent/);
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui');
	} finally {
		await context.close();
	}
});

test('une cible ambiguë est refusée', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes[3].cible.name = 'Doublon'; // après l'ouverture du panneau : la remise en état reste possible
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), /ambiguë/);
	} finally {
		await context.close();
	}
});

test('échec de la remise en état : RemiseEnEtatError', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat = [{ action: 'verifier', cible: { role: 'switch', name: 'Activer' }, coche: false }]; // l'interrupteur est resté activé
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), RemiseEnEtatError);
	} finally {
		await context.close();
	}
});

test('abandon (signal) : arrêt avant la première étape, remise en état tentée', async () => {
	const { context, page } = await ouvrir();
	const controller = new AbortController();
	controller.abort();
	try {
		// Le panneau n'a jamais été ouvert : « Désactiver » est invisible, la remise en état échoue
		// et l'erreur porte l'abandon comme cause.
		await assert.rejects(
			runScenario({ page, scenario: await scenario(), locale: 'fr', mode: 'repetition', signal: controller.signal, timeout: 1000, log: silence }),
			(e) => e instanceof RemiseEnEtatError && /abort/i.test(String(e.cause?.message))
		);
	} finally {
		await context.close();
	}
});

test('film : les repères respectent la durée minimale et les durées de voix', async () => {
	const { context, page } = await ouvrir();
	const recorder = { actif: false, async start() { this.actif = true; return performance.now(); }, async stop() { this.actif = false; } };
	try {
		const reperes = await runScenario({ page, scenario: await scenario(), locale: 'en', mode: 'film', recorder, durees: { message: 1.0 }, timeout: 2000, log: silence });
		const message = reperes.etapes.find((e) => e.id === 'message');
		assert.ok(message.fin - message.debut >= 1.6 - 0.05, `durée ${message.fin - message.debut}`);
		assert.equal(reperes.etapes[0].titre, 'Open the settings');
		assert.ok(reperes.etapes[0].cible.width > 0);
		assert.equal(recorder.actif, false);
	} finally {
		await context.close();
	}
});
