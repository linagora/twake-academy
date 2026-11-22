// studio/bin/tournage.mjs
// npm run tournage -- mail/message-absence --langue fr --mode repetition|captures|film [--voix]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { existsSync } from 'node:fs';
import { captureDir, DISPLAY, FPS, outDir, SCREEN, STUDIO_DIR } from '../lib/config.mjs';
import { fermerEcranSiEchec, startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, naviguer, openBrowser, SessionExpiree } from '../lib/browser.mjs';
import { changerLangue } from '../lib/langue.mjs';
import { tournerPrises } from '../lib/prises.mjs';
import { overlayScript, retraitScript } from '../lib/overlay.mjs';
import { createRecorder } from '../lib/recorder.mjs';
import { RemiseEnEtatError, runScenario } from '../lib/runner.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, mode: { type: 'string', default: 'repetition' }, voix: { type: 'boolean', default: false }, 'tolerer-coupures': { type: 'boolean', default: false } } });
const [id] = positionals;
if (!id || !['fr', 'en'].includes(values.langue) || !['repetition', 'captures', 'film'].includes(values.mode)) {
	console.error('Usage : npm run tournage -- <module/action> --langue fr|en --mode repetition|captures|film [--voix]');
	process.exit(1);
}
const scenario = await loadScenario(id);
if (scenario.animation) throw new Error(`${id} : animation, rien à filmer : npm run animation -- ${id}`);
if (scenario.enregistrement) throw new Error(`${id} : enregistrement fait hors du studio : npm run enregistrement -- ${id}`);
const locale = values.langue;
const adresse = localiser(scenario.url, locale);
const sortie = outDir(id, locale);
await mkdir(sortie, { recursive: true });
const durees = values.voix ? Object.fromEntries(Object.entries(JSON.parse(await readFile(join(sortie, 'voix.json'), 'utf8'))).map(([k, v]) => [k, v.duree])) : {};

const controller = new AbortController();
// Ctrl+C, arrêt ou connexion SSH perdue : on arrête le scénario avant l'étape suivante, la remise en état s'exécute.
// Les signaux suivants n'interrompent pas la remise en état en cours.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
	process.on(signal, () => {
		if (controller.signal.aborted) console.error('Remise en état en cours, patientez…');
		else controller.abort(new Error(`Tournage interrompu (${signal})`));
	});
}
// Terminal fermé (SSH perdu) : écrire dessus ne doit pas faire planter le tournage.
for (const flux of [process.stdout, process.stderr]) flux.on('error', () => {});
const xvfb = await startXvfb();
let code = 0;
const langueCompte = locale !== 'fr' && scenario.langue_compte;
let langueChangee = false;
const calque = overlayScript(scenario.masques.filter((m) => m.css).map((m) => (m.sauf ? { css: m.css, sauf: m.sauf } : m.css)));
const initScript = `${calque};\n${retraitScript(localiser(scenario.retirer, locale))}`;
// Webcam factice (Visio) : Chromium lit la vidéo du scénario à la place d'une caméra et accepte l'accès sans demander.
const camera = scenario.camera_factice ? join(STUDIO_DIR, scenario.camera_factice) : null;
if (camera && !existsSync(camera)) throw new Error(`Webcam factice introuvable : ${camera} (voir donnees/visio-camera.md)`);
const argsExtra = camera ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${camera}`] : [];
const { context, page } = await openBrowser({ url: adresse, mode: 'tournage', locale, initScript, argsExtra }).catch(fermerEcranSiEchec(xvfb));
try {
	await ensureSession(page, adresse);
	// Mail suit la langue du compte Twake : on la bascule pour le tournage, puis on la remet en français (finally).
	if (langueCompte) {
		langueChangee = true;
		await changerLangue(page, { ...langueCompte, de: 'fr', vers: locale, timeout: 60000 });
		await naviguer(page, adresse);
		await ensureSession(page, adresse);
	}
	console.log(`${id} (${locale}, ${values.mode})`);
	const recorder = values.mode === 'film' ? createRecorder({ display: DISPLAY, screen: SCREEN, fps: FPS, file: join(sortie, 'rush.mp4') }) : undefined;
	const reperes = await tournerPrises({ page, url: adresse, mode: values.mode, tolerer: values['tolerer-coupures'], jouer: () => runScenario({ page, scenario, locale, mode: values.mode, recorder, durees, captureDir: captureDir(localiser(scenario.page, locale)), signal: controller.signal, surEchec: (p) => p.screenshot({ path: join(sortie, 'echec.png') }) }) });
	if (values.mode === 'film') await writeFile(join(sortie, 'reperes.json'), JSON.stringify(reperes, null, '\t'));
	console.log('Terminé, remise en état faite.');
} catch (error) {
	console.error(error instanceof RemiseEnEtatError ? `\n!!! ${error.message}\n` : error.message);
	code = error instanceof RemiseEnEtatError ? 2 : error instanceof SessionExpiree ? 3 : 1;
} finally {
	if (langueChangee) {
		// La page des paramètres du compte répond parfois lentement : trois essais avant d'alerter, chacun dans
		// un onglet neuf (l'onglet du tournage, après une longue prise, restait parfois bloqué sur les paramètres).
		for (let essai = 1; essai <= 3; essai++) {
			try {
				const onglet = await context.newPage().catch(() => page);
				await changerLangue(onglet, { ...langueCompte, de: locale, vers: 'fr', timeout: 60000 });
				console.log('Compte Twake remis en français.');
				break;
			} catch (error) {
				if (essai < 3) continue;
				console.error(`\n!!! LANGUE DU COMPTE : remettez le français à la main (${langueCompte.url}). ${error.message}\n`);
				code = 2;
			}
		}
	}
	await context.close().catch(() => {});
	await stopProcess(xvfb);
}
process.exit(code);
