// studio/bin/tournage.mjs
// npm run tournage -- mail/message-absence --langue fr --mode repetition|captures|film [--voix]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { captureDir, DISPLAY, FPS, outDir, SCREEN } from '../lib/config.mjs';
import { startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, openBrowser, SessionExpiree, surveillerCoupures } from '../lib/browser.mjs';
import { OVERLAY_SCRIPT } from '../lib/overlay.mjs';
import { createRecorder } from '../lib/recorder.mjs';
import { RemiseEnEtatError, runScenario } from '../lib/runner.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, mode: { type: 'string', default: 'repetition' }, voix: { type: 'boolean', default: false } } });
const [id] = positionals;
if (!id || !['fr', 'en'].includes(values.langue) || !['repetition', 'captures', 'film'].includes(values.mode)) {
	console.error('Usage : npm run tournage -- <module/action> --langue fr|en --mode repetition|captures|film [--voix]');
	process.exit(1);
}
const scenario = await loadScenario(id);
const locale = values.langue;
const sortie = outDir(id, locale);
await mkdir(sortie, { recursive: true });
const durees = values.voix ? Object.fromEntries(Object.entries(JSON.parse(await readFile(join(sortie, 'voix.json'), 'utf8'))).map(([k, v]) => [k, v.duree])) : {};

const controller = new AbortController();
process.once('SIGINT', () => controller.abort(new Error('Tournage interrompu (Ctrl+C)')));
const xvfb = await startXvfb();
let code = 0;
const { context, page } = await openBrowser({ url: scenario.url, mode: 'tournage', locale, initScript: OVERLAY_SCRIPT });
try {
	await ensureSession(page, scenario.url);
	console.log(`${id} (${locale}, ${values.mode})`);
	const recorder = values.mode === 'film' ? createRecorder({ display: DISPLAY, screen: SCREEN, fps: FPS, file: join(sortie, 'rush.mp4') }) : undefined;
	// Une coupure réseau pendant une prise peut laisser une erreur à l'écran : la prise est refaite
	// (la remise en état a déjà ramené le compte à son état de départ).
	let reperes;
	for (let prise = 1; ; prise++) {
		const coupures = surveillerCoupures(page);
		reperes = await runScenario({ page, scenario, locale, mode: values.mode, recorder, durees, captureDir: captureDir(localiser(scenario.page, locale)), signal: controller.signal });
		coupures.arreter();
		if (values.mode === 'repetition' || coupures.nombre() === 0) break;
		if (prise === 3) throw new Error(`Coupures réseau pendant les 3 prises (${coupures.nombre()} à la dernière) : relancez plus tard.`);
		console.log(`${coupures.nombre()} requête(s) coupée(s) par un changement de réseau : prise ${prise + 1}.`);
	}
	if (values.mode === 'film') await writeFile(join(sortie, 'reperes.json'), JSON.stringify(reperes, null, '\t'));
	console.log('Terminé, remise en état faite.');
} catch (error) {
	console.error(error instanceof RemiseEnEtatError ? `\n!!! ${error.message}\n` : error.message);
	code = error instanceof RemiseEnEtatError ? 2 : error instanceof SessionExpiree ? 3 : 1;
} finally {
	await context.close().catch(() => {});
	await stopProcess(xvfb);
}
process.exit(code);
