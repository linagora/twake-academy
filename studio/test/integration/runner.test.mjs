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
import { LangueIncorrecte, verifierLangue } from '../../lib/langue.mjs';
import { RemiseEnEtatError, runScenario } from '../../lib/runner.mjs';

const fixtures = join(import.meta.dirname, '..', 'fixtures');
const url = pathToFileURL(join(fixtures, 'app.html')).href;
let xvfb;
before(async () => (xvfb = await startXvfb({ display: ':96' })));
after(async () => stopProcess(xvfb));

async function ouvrir() {
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	return openBrowser({ url, mode: 'tournage', display: ':96', profileDir, initScript: OVERLAY_SCRIPT });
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

test('échec de la remise en état après une prise complète : les repères du film restent sur l’erreur', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat = [{ action: 'verifier', cible: { role: 'switch', name: 'Activer' }, coche: false }];
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), (e) => {
			assert.ok(e instanceof RemiseEnEtatError);
			assert.deepEqual(e.reperes?.etapes.map((x) => x.id), s.etapes.map((x) => x.id));
			return true;
		});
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
			(e) => e instanceof RemiseEnEtatError && /abort/i.test(String(e.cause?.message)) && e.reperes === undefined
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

test('une cible délimitée par « dans » lève l’ambiguïté', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes.splice(1, 0, { id: 'deux', titre: 'Deux', action: 'cliquer', cible: { role: 'button', name: 'Doublon', dans: { role: 'group', name: 'Deux' } }, duree: 0.2 });
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.deux), 'oui');
	} finally {
		await context.close();
	}
});

test('saisir dans un champ date le remplit sans sélectionner toute la page', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes.splice(2, 0, { id: 'date', titre: 'Date', action: 'saisir', cible: { role: 'textbox', name: 'Date de début' }, texte: '2027-11-15', duree: 0.2 });
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		assert.equal(await page.locator('#debut').inputValue(), '2027-11-15');
		assert.equal(await page.evaluate(() => String(getSelection())), '');
	} finally {
		await context.close();
	}
});

test('saisir avec coller : le texte arrive d’un coup (une seule saisie, aucune suggestion lettre après lettre)', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes[2] = { ...s.etapes[2], texte: 'camille.martin@example.com', coller: true };
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'film', recorder: { start: async () => 0, stop: async () => {}, actif: false }, timeout: 1000, log: silence });
		assert.equal(await page.locator('#message').inputValue(), 'camille.martin@example.com');
		assert.equal(await page.evaluate(() => document.body.dataset.saisies), '1');
	} finally {
		await context.close();
	}
});

test('cliquer avec fichiers : le sélecteur de fichiers est servi, rien ne s’affiche', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes.splice(2, 0, { id: 'importer', titre: 'Importer', action: 'cliquer', cible: { role: 'button', name: 'Importer' }, fichiers: ['test/fixtures/scenario.yml'], duree: 0.2 });
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.fichier), 'scenario.yml');
	} finally {
		await context.close();
	}
});

test('vider efface un champ saisi pendant le scénario', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat.unshift({ action: 'vider', cible: { role: 'textbox', name: 'Message' } });
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		assert.equal(await page.locator('#message').inputValue(), '');
	} finally {
		await context.close();
	}
});

test('cocher amène l’interrupteur dans l’état voulu sans jamais l’inverser par erreur', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	// Remise en état jouée alors que l'interrupteur est déjà désactivé (échec avant l'activation) : il doit le rester.
	s.etapes = s.etapes.slice(0, 1);
	s.remise_en_etat = [{ action: 'cocher', cible: { role: 'switch', name: 'Activer' }, coche: false }, { action: 'verifier', cible: { role: 'switch', name: 'Activer' }, coche: false }];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		s.etapes = (await scenario()).etapes.slice(0, 2); // ouvre et active
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		assert.equal(await page.locator('#actif').isChecked(), false);
	} finally {
		await context.close();
	}
});

test('choisir prend l’option d’une liste déroulante native par son libellé, sans ouvrir la liste', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	await page.evaluate(() => {
		const liste = document.createElement('select');
		liste.setAttribute('aria-label', 'Action');
		liste.innerHTML = '<option disabled selected>Sélectionner une action</option><option value="move">Déplacer le message</option><option value="read">Marquer comme lu</option>';
		liste.addEventListener('change', () => (document.body.dataset.change = liste.value));
		document.querySelector('main').prepend(liste);
	});
	s.etapes = [{ id: 'action', titre: 'Action', duree: 1, action: 'choisir', cible: { role: 'combobox', name: 'Action' }, option: 'Déplacer le message' }];
	s.remise_en_etat = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		assert.equal(await page.locator('select').inputValue(), 'move');
		assert.equal(await page.evaluate(() => document.body.dataset.change), 'move'); // l'application est prévenue
		s.etapes[0].option = 'Inexistante';
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }));
	} finally {
		await context.close();
	}
});

test('deposer envoie le fichier par la fenêtre de choix, sans l’afficher', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	await page.evaluate(() => {
		const zone = document.createElement('label');
		zone.textContent = 'Cliquez pour téléverser';
		zone.innerHTML += '<input type="file" id="envoi" style="display:none">';
		zone.querySelector('input').addEventListener('change', (e) => (document.body.dataset.fichier = e.target.files[0]?.name));
		document.querySelector('main').prepend(zone);
	});
	s.etapes = [{ id: 'envoi', titre: 'Envoi', duree: 1, action: 'deposer', cible: { texte: 'Cliquez pour téléverser' }, fichier: 'test/fixtures/app.html' }];
	s.remise_en_etat = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.fichier), 'app.html');
	} finally {
		await context.close();
	}
});

test('glisser : pris au centre de la cible, mouvements successifs, lâché à la colonne de vers et à la hauteur de hauteur', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	await page.evaluate(() => {
		const grille = document.createElement('div');
		grille.style.cssText = 'position:fixed;left:300px;top:150px;width:600px;height:600px;background:#eef';
		grille.innerHTML = '<div class="jour" style="position:absolute;left:0;top:0;width:200px;height:600px"><div class="rdv" style="position:absolute;left:20px;top:100px;width:160px;height:60px;background:#88f">Point projet</div></div>'
			+ '<div class="jour" style="position:absolute;left:200px;top:0;width:200px;height:600px"></div>'
			+ '<div class="ligne-14" style="position:absolute;left:0;top:400px;width:600px;height:40px"></div>';
		document.body.append(grille);
		const rdv = grille.querySelector('.rdv');
		const journal = { mouvements: 0 };
		rdv.addEventListener('pointerdown', (e) => Object.assign(journal, { de: [e.clientX, e.clientY], tenu: true }));
		addEventListener('pointermove', () => journal.tenu && journal.mouvements++);
		addEventListener('pointerup', (e) => Object.assign(journal, { a: [e.clientX, e.clientY], tenu: false }));
		window.__glisse = journal;
	});
	s.etapes = [{ id: 'deplacer', titre: 'Déplacer', duree: 1, action: 'glisser', cible: { css: '.rdv' }, vers: { css: '.jour:has(.rdv) + .jour' }, hauteur: { css: '.ligne-14' } }];
	s.remise_en_etat = [];
	try {
		const reperes = await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		const journal = await page.evaluate(() => window.__glisse);
		assert.deepEqual(journal.de, [400, 280]); // centre du rendez-vous
		assert.deepEqual(journal.a, [600, 570]); // centre de la colonne suivante × centre de la ligne de 14 h
		assert.ok(journal.mouvements >= 10, `mouvements : ${journal.mouvements}`);
		// Zoom du film : du rendez-vous pris à l'endroit où il est lâché.
		const { x, y, width, height } = reperes.etapes[0].cible;
		assert.ok(x <= 320 && y <= 250 && x + width >= 680 && y + height >= 600, JSON.stringify(reperes.etapes[0].cible));
	} finally {
		await context.close();
	}
});

test('une cible coupée par le bas d’un panneau qui défile y est amenée avant le clic', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	await page.evaluate(() => {
		const panneau = document.createElement('aside');
		panneau.style.cssText = 'position:fixed;top:100px;right:0;width:300px;height:300px;overflow-y:auto;background:#eee';
		panneau.innerHTML = '<div style="height:270px">Réglages</div><button style="height:60px" onclick="document.body.dataset.lance = 1">Commencer</button><div style="height:20px"></div>';
		document.body.append(panneau);
	});
	s.etapes = [{ id: 'commencer', titre: 'Commencer', duree: 1, action: 'cliquer', cible: { role: 'button', name: 'Commencer' } }];
	s.remise_en_etat = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.lance), '1');
	} finally {
		await context.close();
	}
});

test('un clic qui ouvre une autre page (lien vers une autre application) ne fait pas échouer la prise', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	await page.evaluate(() => {
		const lien = document.createElement('a');
		lien.textContent = 'Revenir au dossier';
		lien.href = `${location.href.split('?')[0]}?dossier`;
		document.querySelector('main').prepend(lien);
	});
	s.masques = [{ css: '#message' }];
	s.etapes = [
		{ id: 'retour', titre: 'Retour', duree: 1, action: 'cliquer', cible: { role: 'link', name: 'Revenir au dossier' } },
		{ id: 'dossier', titre: 'Dossier', duree: 1, action: 'attendre', cible: { role: 'button', name: 'Paramètres' } },
	];
	s.remise_en_etat = [];
	try {
		for (let i = 0; i < 3; i++) {
			await page.goto(`${page.url().split('?')[0]}`);
			await page.evaluate(() => {
				const lien = document.createElement('a');
				lien.textContent = 'Revenir au dossier';
				lien.href = `${location.href.split('?')[0]}?dossier`;
				document.querySelector('main').prepend(lien);
			});
			await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
			assert.match(page.url(), /\?dossier$/);
		}
	} finally {
		await context.close();
	}
});

test('capture.apres photographie l’écran une fois l’action faite', async () => {
	const prendre = async (apres) => {
		const { context, page } = await ouvrir();
		const captureDir = await mkdtemp(join(tmpdir(), 'kb-captures-'));
		const s = await scenario();
		s.etapes[0].capture = { fichier: '01-ouvrir.png', zone: [240, 0, 700, 200], apres };
		try {
			await runScenario({ page, scenario: s, locale: 'fr', mode: 'captures', captureDir, timeout: 2000, log: silence });
			return (await sharp(join(captureDir, '01-ouvrir.png')).raw().toBuffer({ resolveWithObject: true })).data;
		} finally {
			await context.close();
		}
	};
	const avant = await prendre(false);
	const apres = await prendre(true);
	assert.ok(!avant.equals(apres), 'la capture après l’ouverture du panneau doit différer de celle d’avant');
});

test('les zones floutées suivent la page : un contenu apparu après le geste est flouté pendant l’étape suivante', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.masques = [{ role: 'region', name: 'Absence' }]; // le panneau apparaît 300 ms après le clic
	s.etapes = [s.etapes[0], { id: 'pause', titre: 'Pause', action: 'attendre', secondes: 2, duree: 0.2 }];
	s.remise_en_etat = [];
	try {
		const fin = runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		await page.locator('#panneau').waitFor({ state: 'visible' });
		await page.waitForTimeout(800);
		assert.equal(await page.locator('#kb-layer .kb-mask').count(), 1);
		await fin;
	} finally {
		await context.close();
	}
});

test('après la saisie d’une date, le champ perd le focus (sinon l’année reste surlignée sur les captures)', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes = [s.etapes[0], { id: 'date', titre: 'Date', action: 'saisir', cible: { role: 'textbox', name: 'Date de début' }, texte: '2027-11-15', duree: 0.2 }];
	s.remise_en_etat = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'debut');
	} finally {
		await context.close();
	}
});

test('un geste « suite » garde le numéro de l’étape précédente', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes[2].suite = true; // « message » prolonge « activer »
	try {
		const r = await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.deepEqual(r.etapes.map((e) => e.numero), [1, 2, 2, 3]);
	} finally {
		await context.close();
	}
});

test('jmap : rejoue la session de la page (jeton, compte) pour un appel de remise en état', async () => {
	const { createServer } = await import('node:http');
	const recues = [];
	const etatServeur = { isEnabled: false };
	const html = await readFile(join(fixtures, 'jmap.html'), 'utf8');
	const server = createServer((req, res) => {
		if (req.method === 'GET') return res.end(html);
		let corps = '';
		req.on('data', (c) => (corps += c));
		req.on('end', () => {
			const appel = JSON.parse(corps);
			recues.push({ auth: req.headers.authorization, corps: appel });
			res.setHeader('Content-Type', 'application/json');
			res.end(JSON.stringify({ methodResponses: appel.methodCalls.map(([m, , id]) => (m === 'VacationResponse/get' ? [m, { list: [{ id: 'singleton', isEnabled: etatServeur.isEnabled }] }, id] : [m, { updated: { singleton: null } }, id])) }));
		});
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	const { context, page } = await openBrowser({ url: `http://127.0.0.1:${server.address().port}/`, mode: 'tournage', display: ':96', profileDir, initScript: OVERLAY_SCRIPT });
	try {
		const s = await scenario();
		s.etapes = [{ id: 'ouvrir', titre: 'Ouvrir', action: 'cliquer', cible: { role: 'button', name: 'Paramètres' }, duree: 0.2 }, { id: 'pause', titre: 'Pause', action: 'attendre', secondes: 0.5, duree: 0.2 }];
		s.masques = [];
		s.remise_en_etat = [{ action: 'jmap', using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:vacationresponse'], appels: [['VacationResponse/set', { accountId: '$compte', update: { singleton: { htmlBody: null } } }]] }];
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		const appel = recues.at(-1);
		assert.equal(appel.auth, 'Bearer jeton-test');
		assert.deepEqual(appel.corps.methodCalls[0], ['VacationResponse/set', { accountId: 'A1', update: { singleton: { htmlBody: null } } }, '0']);
	} finally {
		await context.close();
		server.close();
	}
});

test('les repères gardent l’option zoom de chaque geste', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes[2].zoom = false;
	try {
		const r = await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.deepEqual(r.etapes.map((e) => e.zoom), [undefined, undefined, false, undefined]);
	} finally {
		await context.close();
	}
});

test('un masque CSS suit la page image par image : un contenu qui apparaît est flouté aussitôt', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.masques = [{ css: '[aria-label="Secrète"]' }];
	s.etapes = [{ id: 'pause', titre: 'Pause', action: 'attendre', secondes: 1.5, duree: 0.2 }];
	s.remise_en_etat = [];
	try {
		const fin = runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		await page.waitForTimeout(500);
		const masquee = await page.evaluate(async () => {
			const el = document.createElement('ul');
			el.setAttribute('aria-label', 'Secrète');
			el.innerHTML = '<li>adresse@exemple.test</li>';
			document.body.append(el);
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			return document.querySelectorAll('#kb-layer .kb-mask').length;
		});
		assert.equal(masquee, 1);
		await fin;
	} finally {
		await context.close();
	}
});

test('film : un enregistrement qui plante fait échouer la prise, et la remise en état s’exécute', async () => {
	const { context, page } = await ouvrir();
	let etapes = 0;
	const recorder = {
		actif: false,
		async start() { this.actif = true; return performance.now(); },
		verifier() { if (++etapes >= 2) throw new Error('ffmpeg s’est arrêté pendant le film (code 1)'); },
		async stop() { this.actif = false; },
	};
	try {
		await assert.rejects(runScenario({ page, scenario: await scenario(), locale: 'fr', mode: 'film', recorder, timeout: 2000, log: silence }), /ffmpeg/);
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui');
	} finally {
		await context.close();
	}
});

test('remise : une étape facultative en échec n’empêche pas les suivantes', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat = [{ action: 'cliquer', cible: { role: 'button', name: 'Inexistant' }, facultatif: true }, ...s.remise_en_etat];
	const journal = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: (m) => journal.push(m) });
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui');
		assert.ok(journal.some((m) => /facultative/.test(m) && /Inexistant/.test(m)), journal.join('\n'));
	} finally {
		await context.close();
	}
});

test('jmap controle : l’état relu sur le serveur fait foi', async () => {
	const { createServer } = await import('node:http');
	const etatServeur = { isEnabled: true };
	const html = await readFile(join(fixtures, 'jmap.html'), 'utf8');
	const server = createServer((req, res) => {
		if (req.method === 'GET') return res.end(html);
		let corps = '';
		req.on('data', (c) => (corps += c));
		req.on('end', () => {
			const appel = JSON.parse(corps);
			res.setHeader('Content-Type', 'application/json');
			res.end(JSON.stringify({ methodResponses: appel.methodCalls.map(([m, , id]) => (m === 'VacationResponse/get' ? [m, { list: [{ isEnabled: etatServeur.isEnabled }] }, id] : [m, {}, id])) }));
		});
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const { context, page } = await openBrowser({ url: `http://127.0.0.1:${server.address().port}/`, mode: 'tournage', display: ':96', profileDir: await mkdtemp(join(tmpdir(), 'kb-profile-')), initScript: OVERLAY_SCRIPT });
	const s = await scenario();
	s.etapes = [{ id: 'ouvrir', titre: 'Ouvrir', action: 'cliquer', cible: { role: 'button', name: 'Paramètres' }, duree: 0.2 }];
	s.masques = [];
	s.remise_en_etat = [{ action: 'jmap', using: ['urn:ietf:params:jmap:core'], appels: [['VacationResponse/get', { accountId: '$compte' }]], controle: { '0.list.0.isEnabled': false } }];
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence }), (e) => e instanceof RemiseEnEtatError && /isEnabled/.test(e.message));
		etatServeur.isEnabled = false;
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
	} finally {
		await context.close();
		server.close();
	}
});

test('garde : une réponse automatique activée sans date de début lointaine est bloquée avant le serveur', async () => {
	const { createServer } = await import('node:http');
	const recues = [];
	const envoyer = (singleton) => `fetch('/jmap', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify({ using: [], methodCalls: [['VacationResponse/set', { accountId: 'A1', update: { singleton: ${JSON.stringify(singleton)} } }, '0']] }) })`;
	const loin = new Date(Date.now() + 365 * 86400000).toISOString();
	const html = `<!doctype html><meta charset="utf-8"><button onclick="${envoyer({ isEnabled: true, fromDate: loin }).replace(/"/g, '&quot;')}">Bon</button><button onclick="${envoyer({ isEnabled: true }).replace(/"/g, '&quot;')}">Immédiat</button>`;
	const server = createServer((req, res) => {
		if (req.method === 'GET') return res.end(html);
		let corps = '';
		req.on('data', (c) => (corps += c));
		req.on('end', () => (recues.push(JSON.parse(corps).methodCalls[0][1].update.singleton), res.end('{"methodResponses":[]}')));
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const { context, page } = await openBrowser({ url: `http://127.0.0.1:${server.address().port}/`, mode: 'tournage', display: ':96', profileDir: await mkdtemp(join(tmpdir(), 'kb-profile-')), initScript: OVERLAY_SCRIPT });
	const s = await scenario();
	s.garde_reponse_automatique = true;
	s.masques = [];
	s.remise_en_etat = [];
	const clic = (name) => ({ id: name.toLowerCase(), titre: name, action: 'cliquer', cible: { role: 'button', name }, duree: 0.2 });
	try {
		s.etapes = [clic('Bon'), { id: 'pause', titre: 'Pause', action: 'attendre', secondes: 0.5, duree: 0.2 }];
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(recues.length, 1);
		s.etapes = [clic('Immédiat'), { id: 'pause', titre: 'Pause', action: 'attendre', secondes: 0.5, duree: 0.2 }];
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence }), /garde/i);
		assert.equal(recues.length, 1, 'la requête dangereuse ne doit pas atteindre le serveur');
	} finally {
		await context.close();
		server.close();
	}
});

test('les masques CSS du scénario s’appliquent dès le chargement de chaque page (script injecté)', async () => {
	const { overlayScript } = await import('../../lib/overlay.mjs');
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	const { context, page } = await openBrowser({ url, mode: 'tournage', display: ':96', profileDir, initScript: overlayScript(['nav[aria-label="Dossiers"]']) });
	const masques = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(document.querySelectorAll('#kb-layer .kb-mask').length))));
	try {
		assert.equal(await masques(), 1);
		await page.reload({ waitUntil: 'domcontentloaded' });
		assert.equal(await masques(), 1);
	} finally {
		await context.close();
	}
});

test('capture.englobe : le cadre contient tous les éléments désignés (rien de coupé)', async () => {
	const { context, page } = await ouvrir();
	const captureDir = await mkdtemp(join(tmpdir(), 'kb-captures-'));
	const s = await scenario();
	const message = { role: 'textbox', name: 'Message' };
	const enregistrer = { role: 'button', name: 'Enregistrer' };
	s.etapes[2].capture = { fichier: '03-message.png', englobe: [{ role: 'button', name: 'Paramètres' }, enregistrer], marge: 10 };
	// Éléments éloignés : un cadre centré sur le seul champ Message ne pourrait pas contenir les deux boutons.
	await page.evaluate(() => document.getElementById('panneau').insertAdjacentHTML('afterbegin', '<div style="height:700px"></div>'));
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'captures', captureDir, timeout: 2000, log: silence });
		const haut = (await page.getByRole('button', { name: 'Paramètres', exact: true }).boundingBox()).y;
		const bas = await page.getByRole(enregistrer.role, { name: enregistrer.name, exact: true }).boundingBox();
		const meta = await sharp(join(captureDir, '03-message.png')).metadata();
		assert.ok(meta.height >= bas.y + bas.height - haut + 20, `hauteur ${meta.height}`);
		void message;
	} finally {
		await context.close();
	}
});

test('cliquer attend que la cible soit immobile : un menu qui glisse en s’ouvrant reçoit le clic à sa place finale', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	await page.evaluate(() => {
		const piege = document.createElement('button');
		piege.textContent = 'Piège';
		piege.style.cssText = 'position:fixed;left:400px;top:300px;width:200px;height:16px;padding:0;border:0';
		piege.onclick = () => (document.body.dataset.clic = 'piège');
		const cible = document.createElement('button');
		cible.textContent = 'Cible';
		cible.style.cssText = 'position:fixed;left:400px;top:300px;width:200px;height:16px;padding:0;border:0;z-index:2;transition:transform 400ms linear';
		cible.onclick = () => (document.body.dataset.clic = 'cible');
		document.body.append(piege, cible);
		requestAnimationFrame(() => requestAnimationFrame(() => (cible.style.transform = 'translateY(600px)')));
	});
	s.etapes = [{ id: 'menu', titre: 'Menu', duree: 0.2, action: 'cliquer', cible: { role: 'button', name: 'Cible' } }];
	s.remise_en_etat = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.clic), 'cible');
	} finally {
		await context.close();
	}
});

test('garde_chat : un message envoyé, modifié ou supprimé est bloqué avant le serveur Matrix ; la sourdine passe', async () => {
	const { createServer } = await import('node:http');
	const recues = [];
	const salon = '/_matrix/client/v3/rooms/!salon%3Aexemple.test';
	const appel = (chemin) => `fetch('${chemin}', { method: 'PUT', headers: { Authorization: 'Bearer t' }, body: '{}' })`;
	const html = `<!doctype html><meta charset="utf-8"><button onclick="${appel('/_matrix/client/v3/pushrules/global/room/!salon%3Aexemple.test')}">Sourdine</button><button onclick="${appel(`${salon}/send/m.room.message/t1`)}">Envoyer</button><button onclick="${appel(`${salon}/redact/%24ev/t2`)}">Supprimer</button>`;
	const server = createServer((req, res) => {
		if (req.method === 'GET') return res.end(html);
		recues.push(req.url.split('/').slice(4, 6).join('/'));
		req.resume();
		req.on('end', () => res.end('{}'));
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const { context, page } = await openBrowser({ url: `http://127.0.0.1:${server.address().port}/`, mode: 'tournage', display: ':96', profileDir: await mkdtemp(join(tmpdir(), 'kb-profile-')), initScript: OVERLAY_SCRIPT });
	const s = await scenario();
	s.garde_chat = true;
	s.masques = [];
	s.remise_en_etat = [];
	const clic = (name) => ({ id: name.toLowerCase(), titre: name, action: 'cliquer', cible: { role: 'button', name }, duree: 0.2 });
	const pause = { id: 'pause', titre: 'Pause', action: 'attendre', secondes: 0.5, duree: 0.2 };
	try {
		s.etapes = [clic('Sourdine'), pause];
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.deepEqual(recues, ['pushrules/global']);
		for (const bouton of ['Envoyer', 'Supprimer']) {
			s.etapes = [clic(bouton), pause];
			await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence }), /Twake Chat/);
		}
		assert.deepEqual(recues, ['pushrules/global'], 'ni message ni suppression ne doivent atteindre le serveur');
	} finally {
		await context.close();
		server.close();
	}
});

test('garde_envoi : un envoi de mail est bloqué avant le serveur et fait échouer la prise', async () => {
	const { createServer } = await import('node:http');
	const recues = [];
	const appel = (methode) => `fetch('/jmap', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify({ using: [], methodCalls: [['${methode}', { accountId: 'A1' }, '0']] }) })`;
	const html = `<!doctype html><meta charset="utf-8"><button onclick="${appel('Email/get')}">Lire</button><button onclick="${appel('EmailSubmission/set')}">Envoyer</button>`;
	const server = createServer((req, res) => {
		if (req.method === 'GET') return res.end(html);
		let corps = '';
		req.on('data', (c) => (corps += c));
		req.on('end', () => (recues.push(JSON.parse(corps).methodCalls[0][0]), res.end('{"methodResponses":[]}')));
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	const { context, page } = await openBrowser({ url: `http://127.0.0.1:${server.address().port}/`, mode: 'tournage', display: ':96', profileDir: await mkdtemp(join(tmpdir(), 'kb-profile-')), initScript: OVERLAY_SCRIPT });
	const s = await scenario();
	s.garde_envoi = true;
	s.masques = [];
	s.remise_en_etat = [];
	const clic = (name) => ({ id: name.toLowerCase(), titre: name, action: 'cliquer', cible: { role: 'button', name }, duree: 0.2 });
	const pause = { id: 'pause', titre: 'Pause', action: 'attendre', secondes: 0.5, duree: 0.2 };
	try {
		s.etapes = [clic('Lire'), pause];
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.deepEqual(recues, ['Email/get']);
		s.etapes = [clic('Envoyer'), pause];
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence }), /envoi/i);
		assert.deepEqual(recues, ['Email/get'], 'l’envoi ne doit pas atteindre le serveur');
	} finally {
		await context.close();
		server.close();
	}
});

test('verifier absent : la préparation refuse de démarrer si la cible est visible', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	try {
		s.preparation = [{ action: 'verifier', cible: { role: 'button', name: 'Inexistant' }, absent: true }];
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
		s.preparation = [{ action: 'verifier', cible: { role: 'button', name: 'Paramètres' }, absent: true }];
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), /Paramètres/);
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui', 'la remise en état s’exécute quand même');
	} finally {
		await context.close();
	}
});

test('delai : une cible qui apparaît après l’attente ordinaire est attendue jusqu’au délai', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.masques = [];
	s.remise_en_etat = [];
	const attendre = (extra) => ({ id: 'resultat', titre: 'Résultat', action: 'attendre', cible: { role: 'button', name: 'Tardif' }, duree: 0.2, ...extra });
	const apparaitre = () => page.evaluate(() => setTimeout(() => document.body.insertAdjacentHTML('beforeend', '<button>Tardif</button>'), 1800));
	try {
		s.etapes = [attendre()];
		await apparaitre();
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), /Tardif/);
		await page.reload();
		s.etapes = [attendre({ delai: 5 })];
		await apparaitre();
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence });
	} finally {
		await context.close();
	}
});

test('si : le geste n’est joué que si sa condition est visible', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.masques = [];
	s.etapes = [{ id: 'pause', titre: 'Pause', action: 'attendre', secondes: 0.2, duree: 0.2 }];
	s.remise_en_etat = [
		{ action: 'cliquer', cible: { role: 'button', name: 'Inexistant' }, si: { role: 'button', name: 'Absent aussi' } },
		{ action: 'cliquer', cible: { role: 'button', name: 'Paramètres' }, si: { role: 'button', name: 'Paramètres' } },
	];
	try {
		const debut = Date.now();
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 3000, log: silence });
		assert.ok(Date.now() - debut < 2500, 'une condition absente ne fait pas attendre');
		await page.getByRole('button', { name: 'Désactiver' }).waitFor({ timeout: 2000 }); // le panneau s'ouvre 300 ms après le clic : le geste conditionné a été joué
	} finally {
		await context.close();
	}
});

test('capture.apres : une cible qui disparaît avec son geste (bouton qui ferme sa fenêtre) ne fait pas échouer la capture', async () => {
	const { context, page } = await ouvrir();
	const captureDir = await mkdtemp(join(tmpdir(), 'kb-captures-'));
	const s = await scenario();
	s.masques = [];
	s.remise_en_etat = [];
	s.etapes = [{ id: 'inserer', titre: 'Insérer', action: 'cliquer', cible: { role: 'button', name: 'Éphémère' }, capture: { fichier: '01-inserer.png', zone: [240, 0, 700, 200], apres: true }, duree: 0.2 }];
	try {
		await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('afterbegin', '<button onclick="this.remove()">Éphémère</button>'));
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'captures', captureDir, timeout: 1000, log: silence });
		await readFile(join(captureDir, '01-inserer.png'));
	} finally {
		await context.close();
	}
});

test('une cible hors de l’écran est amenée dans la vue avant le geste', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.masques = [];
	s.remise_en_etat = [];
	s.etapes = [{ id: 'bas', titre: 'Bas', action: 'cliquer', cible: { role: 'button', name: 'Tout en bas' }, duree: 0.2 }];
	try {
		await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('beforeend', '<div style="height:3000px"></div><button onclick="document.body.dataset.bas=\'oui\'">Tout en bas</button>'));
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.bas), 'oui');
	} finally {
		await context.close();
	}
});

test('masque CSS « sauf » : la zone d’une fenêtre posée par-dessus reste nette, le reste est flouté', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.masques = [{ css: '#liste', sauf: '[role="dialog"]' }];
	s.etapes = [{ id: 'pause', titre: 'Pause', action: 'attendre', secondes: 1.5, duree: 0.2 }];
	s.remise_en_etat = [];
	try {
		await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div id="liste" style="position:fixed;left:300px;top:300px;width:600px;height:400px;background:#eee">adresse@exemple.test</div>'));
		const fin = runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		await page.waitForTimeout(500);
		const lire = () => page.evaluate(async () => {
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			return [...document.querySelectorAll('#kb-layer .kb-mask')].map((m) => m.style.clipPath);
		});
		assert.deepEqual(await lire(), [''], 'sans fenêtre : flou entier');
		await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div role="dialog" style="position:fixed;left:400px;top:350px;width:200px;height:100px;background:#fff">Formulaire</div>'));
		const [clip] = await lire();
		assert.match(clip, /evenodd/, 'avec fenêtre : la zone de la fenêtre est découpée du flou');
		assert.match(clip, /100px 50px/, 'trou placé à la position de la fenêtre, relative au masque');
		await fin;
	} finally {
		await context.close();
	}
});

test('cible CSS : dans et index désignent un élément parmi plusieurs, une cible ambiguë demande un index', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes = [
		{ id: 'groupe', titre: 'Groupe', action: 'cliquer', cible: { css: 'button', dans: { role: 'group', name: 'Deux' } }, duree: 0.2 },
		{ id: 'dernier', titre: 'Dernier', action: 'survoler', cible: { texte: 'Doublon', index: -1 }, duree: 0.2 },
		{ id: 'ouvrir', titre: 'Ouvrir', action: 'cliquer', cible: { css: 'main > button', index: 0 }, duree: 0.2 },
		{ id: 'activer', titre: 'Activer', action: 'cocher', coche: true, cible: { css: 'input[role="switch"]', dans: { css: '#panneau' } }, duree: 0.2 },
	];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.deux), 'oui');
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui', 'panneau ouvert par la cible CSS indexée, puis remise en état');
		s.etapes = [{ id: 'ambigu', titre: 'Ambigu', action: 'cliquer', cible: { css: 'button:has-text("Doublon")' }, duree: 0.2 }];
		s.remise_en_etat = [];
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), /Cible ambiguë : 2 éléments css « button:has-text\("Doublon"\) » \(préciser dans: ou index:\)/);
	} finally {
		await context.close();
	}
});

test('garde-fou de langue : vérifié avant le premier geste, avant chaque capture, au début et à la fin du film', async () => {
	const moments = async (mode) => {
		const { context, page } = await ouvrir();
		const vus = [];
		const recorder = { actif: false, async start() { this.actif = true; return performance.now(); }, async stop() { this.actif = false; } };
		try {
			await runScenario({ page, scenario: await scenario(), locale: 'fr', mode, recorder, captureDir: await mkdtemp(join(tmpdir(), 'kb-captures-')), timeout: 2000, log: silence, verifierLangue: async (m) => vus.push(m) });
			return vus;
		} finally {
			await context.close();
		}
	};
	assert.deepEqual(await moments('captures'), ['avant le premier geste', 'avant 01-ouvrir.png', 'avant 02-enregistrer.png']);
	assert.deepEqual(await moments('repetition'), ['avant le premier geste', 'avant 01-ouvrir.png', 'avant 02-enregistrer.png']);
	assert.deepEqual(await moments('film'), ['avant le premier geste', 'avant le film', 'à la fin du film']);
});

test('garde-fou de langue : une page dans une autre langue arrête la prise avant toute capture', async () => {
	const { context, page } = await ouvrir();
	const captureDir = await mkdtemp(join(tmpdir(), 'kb-captures-'));
	const s = await scenario();
	s.remise_en_etat = [];
	// La page de test (lang="fr") tient lieu d'application reconnue.
	const applications = [{ nom: 'Fixture', hote: /^$/, lang: true, temoins: [{ fr: { role: 'button', name: 'Paramètres' }, en: { role: 'button', name: 'Settings' } }] }];
	try {
		await assert.rejects(
			runScenario({ page, scenario: s, locale: 'en', mode: 'captures', captureDir, timeout: 1000, log: silence, verifierLangue: (moment) => verifierLangue(page, { voulue: 'en', applications, attente: 1000, pause: 50, moment }) }),
			(e) => e instanceof LangueIncorrecte && /prise en anglais, avant le premier geste, mais Fixture affiche français \(témoin button « Paramètres », attribut lang « fr »\)/.test(e.message)
		);
		assert.equal(await page.locator('#panneau').isHidden(), true, 'aucun geste joué');
		await assert.rejects(readFile(join(captureDir, '01-ouvrir.png')), /ENOENT/);
	} finally {
		await context.close();
	}
});

// Changement de la prise : l'enregistrement de l'interrupteur activé (body[data-enregistre="true"]), défait en
// désactivant puis en enregistrant de nouveau.
const changement = (extra = {}) => ({
	nom: 'enregistrement activé',
	defaire: [{ action: 'cliquer', cible: { role: 'button', name: 'Désactiver' } }, { action: 'cliquer', cible: { role: 'button', name: 'Enregistrer' } }],
	controle: [{ action: 'verifier', absent: true, cible: { css: 'body[data-enregistre="true"]' } }],
	...extra,
});

test('changements : défaits après la remise en état puis contrôlés', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat = [];
	s.changements = [changement()];
	const journal = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: (m) => journal.push(m) });
		assert.equal(await page.evaluate(() => document.body.dataset.enregistre), 'false');
		assert.ok(journal.includes('  remis : enregistrement activé (contrôlé)'), journal.join('\n'));
	} finally {
		await context.close();
	}
});

test('changements : un reste d’une prise précédente arrête la prise, sans être défait (code 2)', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat = [];
	s.changements = [changement()];
	try {
		await page.evaluate(() => (document.body.dataset.enregistre = 'true'));
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), (e) => {
			assert.ok(e instanceof RemiseEnEtatError);
			assert.equal(e.restes.length, 1);
			assert.equal(e.restes[0].quoi, 'enregistrement activé');
			assert.match(e.restes[0].detail, /déjà présent avant la prise.*non défait : .*changements\[0\]\.controle\[0\].*ne devrait pas être affiché/);
			assert.match(e.cause.message, /État de départ du compte inattendu : enregistrement activé/);
			return true;
		});
		assert.equal(await page.locator('#panneau').isHidden(), true, 'aucun geste de la prise');
		assert.equal(await page.evaluate(() => document.body.dataset.remise), undefined, 'rien de défait');
	} finally {
		await context.close();
	}
});

test('changements : ce qui reste après la remise en état est nommé, avec le geste de la remise en échec', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.changements = [changement({ defaire: [] })];
	// Remise en état qui échoue : les changements ne sont plus défaits (écran inconnu), seulement contrôlés.
	s.remise_en_etat = [{ action: 'cliquer', cible: { role: 'button', name: 'Fermer' } }];
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 500, log: silence }), (e) => {
			assert.ok(e instanceof RemiseEnEtatError);
			assert.deepEqual(e.restes.map((r) => r.quoi), ['remise_en_etat[0] (cliquer button « Fermer »)', 'enregistrement activé']);
			assert.match(e.restes[0].detail, /Cible introuvable : button « Fermer »/);
			assert.match(e.restes[1].detail, /encore présent après la remise en état/);
			assert.match(e.message, /REMISE EN ÉTAT ÉCHOUÉE[\s\S]*- enregistrement activé : encore présent/);
			return true;
		});
	} finally {
		await context.close();
	}
});

test('aller recharge une adresse : un contrôle lit l’état après rechargement', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat = [];
	// Sans defaire : l'état de la page (non gardé par un serveur) disparaît au rechargement.
	s.changements = [changement({ defaire: [], controle: [{ action: 'aller', url }, { action: 'attendre', cible: { role: 'button', name: 'Paramètres' } }, ...changement().controle] })];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.enregistre), undefined);
	} finally {
		await context.close();
	}
});

test('aller avec si : la page n’est rechargée que si la cible est affichée', async () => {
	const { context, page } = await ouvrir();
	await page.evaluate(() => (document.body.dataset.marque = 'oui'));
	const s = await scenario();
	s.etapes = [{ id: 'recharger', titre: 'Recharger', action: 'aller', url, si: { css: '#absente' }, duree: 0.2 }];
	s.remise_en_etat = [];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.marque), 'oui');
		s.etapes[0].si = { role: 'button', name: 'Paramètres' };
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.marque ?? null), null);
	} finally {
		await context.close();
	}
});

test('cliquer double : un double clic, que la page reçoit', async () => {
	const { context, page } = await ouvrir();
	await page.evaluate(() => {
		const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Paramètres');
		b.addEventListener('dblclick', () => (document.body.dataset.double = 'oui'));
	});
	const s = await scenario();
	s.etapes = [{ id: 'ouvrir', titre: 'Ouvrir', action: 'cliquer', double: true, cible: { role: 'button', name: 'Paramètres' }, duree: 0.2 }];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.double), 'oui');
	} finally {
		await context.close();
	}
});

test('cliquer avec modificateurs : la page reçoit un Ctrl+clic, puis la touche est relâchée', async () => {
	const { context, page } = await ouvrir();
	await page.evaluate(() => {
		const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Paramètres');
		b.addEventListener('click', (e) => (document.body.dataset.ctrl = String(e.ctrlKey)));
		addEventListener('keyup', (e) => e.key === 'Control' && (document.body.dataset.relache = 'oui'));
	});
	const s = await scenario();
	s.etapes = [{ id: 'ajouter', titre: 'Ajouter', action: 'cliquer', modificateurs: ['Control'], cible: { role: 'button', name: 'Paramètres' }, duree: 0.2 }];
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.evaluate(() => document.body.dataset.ctrl), 'true');
		assert.equal(await page.evaluate(() => document.body.dataset.relache), 'oui');
	} finally {
		await context.close();
	}
});

test('saisir sans cible : la frappe arrive au curseur, sans clic ni sélection du texte déjà là', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes.splice(3, 0, { id: 'suite', titre: 'Suite', action: 'saisir', texte: ' demain', duree: 0.2 });
	try {
		await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		assert.equal(await page.locator('#message').inputValue(), 'Absent demain');
	} finally {
		await context.close();
	}
});

test('curseur dessiné : un seul, celui de la page principale, qui suit le geste au-dessus d’un cadre', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	await page.evaluate(() => {
		const f = document.createElement('iframe');
		f.style.cssText = 'position:fixed;left:400px;top:200px;width:600px;height:400px;border:0';
		f.srcdoc = '<button style="margin:150px 250px">Dans le cadre</button>';
		document.body.append(f);
	});
	await page.waitForTimeout(500);
	s.etapes = [{ id: 'survol', titre: 'Survol', duree: 1, action: 'survoler', cible: { role: 'button', name: 'Dans le cadre' } }];
	s.remise_en_etat = [];
	try {
		const reperes = await runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 2000, log: silence });
		const b = reperes.etapes[0].cible;
		const pos = await page.evaluate(() => ['left', 'top'].map((k) => parseFloat(document.getElementById('kb-cursor').style[k])));
		assert.deepEqual(pos.map(Math.round), [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]);
		// Le cadre garde son calque (flou, encadré, onde du clic), sans curseur dessiné, même quand le studio le réaffiche.
		const cadre = page.frames().find((f) => f !== page.mainFrame());
		const affichage = () => cadre.evaluate(() => getComputedStyle(document.getElementById('kb-cursor')).display);
		assert.equal(await affichage(), 'none');
		await cadre.evaluate(() => window.__kb.cursor(true));
		assert.equal(await affichage(), 'none');
	} finally {
		await context.close();
	}
});
