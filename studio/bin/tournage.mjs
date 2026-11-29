// studio/bin/tournage.mjs
// npm run tournage -- mail/message-absence --langue fr --mode repetition|captures|film [--voix]
// npm run tournage -- ia/creer-assistant --langue fr --verifier-seulement   (relit l'état du compte sans rien tourner)
// Codes : 0 succès ; 1 échec (remise en état faite) ; 2 compte non remis en état (la liste dit quoi : langue du compte,
// élément créé, geste de la remise) ; 3 session expirée ; 4 langue de l'interface incorrecte (prise arrêtée).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { existsSync } from 'node:fs';
import { adapterAuCompte } from '../lib/compte.mjs';
import { captureDir, COMPTE, DISPLAY, FPS, outDir, SCREEN, STUDIO_DIR } from '../lib/config.mjs';
import { fermerEcranSiEchec, startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, naviguer, openBrowser, SessionExpiree } from '../lib/browser.mjs';
import { changerLangue, garantirLangue, LANGUE_COMPTE, LangueIncorrecte, lireLangueCompte, NOMS_LANGUES, resumerLangue, verifierLangue } from '../lib/langue.mjs';
import { tournerPrises } from '../lib/prises.mjs';
import { overlayScript, retraitScript } from '../lib/overlay.mjs';
import { suivreJmap } from '../lib/jmap.mjs';
import { createRecorder } from '../lib/recorder.mjs';
import { controlerChangements, masquesCalque, RemiseEnEtatError, runScenario } from '../lib/runner.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, mode: { type: 'string', default: 'repetition' }, voix: { type: 'boolean', default: false }, 'tolerer-coupures': { type: 'boolean', default: false }, 'verifier-seulement': { type: 'boolean', default: false } } });
const [id] = positionals;
if (!id || !['fr', 'en'].includes(values.langue) || !['repetition', 'captures', 'film'].includes(values.mode)) {
	console.error('Usage : npm run tournage -- <module/action> --langue fr|en --mode repetition|captures|film [--voix] | --verifier-seulement');
	process.exit(1);
}
const scenario = await loadScenario(id);
if (scenario.animation) throw new Error(`${id} : animation, rien à filmer : npm run animation -- ${id}`);
if (scenario.enregistrement) throw new Error(`${id} : enregistrement fait hors du studio : npm run enregistrement -- ${id}`);
const locale = values.langue;
const seulementVerifier = values['verifier-seulement'];
const adresse = localiser(scenario.url, locale);
const sortie = outDir(id, locale);
await mkdir(sortie, { recursive: true });
const durees = values.voix && !seulementVerifier ? Object.fromEntries(Object.entries(JSON.parse(await readFile(join(sortie, 'voix.json'), 'utf8'))).map(([k, v]) => [k, v.duree])) : {};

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
// Ce qui n'a pas été remis, dit précisément à la fin (code 2) : [{ quoi, detail }].
const restes = [];
// Mail suit la langue du compte Twake : la prise anglaise la bascule, puis la remet en français (finally).
const langueCompte = locale !== 'fr' && scenario.langue_compte;
// Réglage de la langue du compte que le garde-fou remet si l'application n'affiche pas la bonne langue.
const reglageLangue = scenario.langue_compte ?? adapterAuCompte(LANGUE_COMPTE, COMPTE);
const libelle = (l) => reglageLangue.libelles[l] ?? l;
let langueAremettre = false;
// Témoins de langue du scénario, pris dans le fichier brut : localiser les réduirait à une seule langue.
const temoins = scenario.langue_temoins;
const calque = overlayScript(masquesCalque(localiser(scenario.masques, locale)));
const initScript = `${calque};\n${retraitScript(localiser(scenario.retirer, locale))}`;
// Webcam factice (Visio) : Chromium lit la vidéo du scénario à la place d'une caméra et accepte l'accès sans demander.
const camera = scenario.camera_factice ? join(STUDIO_DIR, scenario.camera_factice) : null;
if (camera && !existsSync(camera)) throw new Error(`Webcam factice introuvable : ${camera} (voir donnees/visio-camera.md)`);
// Micro factice (transcription de démonstration) : Chromium lit ce son en boucle à la place d'un micro.
const micro = scenario.micro_factice ? join(STUDIO_DIR, localiser(scenario.micro_factice, locale)) : null;
if (micro && !existsSync(micro)) throw new Error(`Micro factice introuvable : ${micro} (voir donnees/visio-compte-rendu-demo.md)`);
const argsExtra = [
	...(camera || micro ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] : []),
	...(camera ? [`--use-file-for-fake-video-capture=${camera}`] : []),
	...(micro ? [`--use-file-for-fake-audio-capture=${micro}`] : []),
];
const { context, page } = await openBrowser({ url: seulementVerifier ? reglageLangue.url : adresse, mode: 'tournage', locale, initScript, argsExtra }).catch(fermerEcranSiEchec(xvfb));
// Session JMAP relevée dès les premières requêtes de l'application : le contrôle de l'état de départ peut lire le compte.
const jmap = suivreJmap(page);

/** Bascule de la langue du compte pour une prise (ou une lecture) dans une autre langue que le français. */
async function basculerLangue() {
	if (!langueCompte) return;
	langueAremettre = true;
	await changerLangue(page, { ...langueCompte, de: 'fr', vers: locale, timeout: 60000 });
	await naviguer(page, adresse);
	await ensureSession(page, adresse);
}

/** Tournage : garde-fou de langue avant le premier geste, puis les prises. */
async function tourner() {
	await ensureSession(page, adresse);
	await basculerLangue();
	// Avant le premier geste : la langue affichée est celle de la prise, sinon la langue du compte est remise et revérifiée.
	const { change, jugement } = await garantirLangue(page, { voulue: locale, url: adresse, langueCompte: reglageLangue, temoins });
	if (change && locale !== 'fr') langueAremettre = true;
	console.log(`${id} (${locale}, ${values.mode}, compte ${COMPTE.nom})`);
	console.log(jugement.ok ? `Langue de l'interface vérifiée : ${resumerLangue(jugement)}` : `Langue de l'interface ${resumerLangue(jugement)} : relire chaque image.`);
	let signale = false;
	const verifierAvant = async (moment) => {
		// Pendant la prise, la page est prête : un indice absent ne viendra pas en attendant longtemps.
		const j = await verifierLangue(page, { voulue: locale, temoins, moment, attente: 3000 });
		if (j.ok === null && !signale) {
			signale = true;
			console.log(`     langue ${moment} : ${resumerLangue(j)}, relire les images`);
		} else if (j.ok) console.log(`     langue vérifiée ${moment} : ${NOMS_LANGUES[locale]}`);
	};
	const recorder = values.mode === 'film' ? createRecorder({ display: DISPLAY, screen: SCREEN, fps: FPS, file: join(sortie, 'rush.mp4') }) : undefined;
	const reperes = await tournerPrises({ page, url: adresse, mode: values.mode, tolerer: values['tolerer-coupures'], jouer: () => runScenario({ page, scenario, locale, mode: values.mode, recorder, durees, captureDir: captureDir(localiser(scenario.page, locale)), signal: controller.signal, verifierLangue: verifierAvant, jmap, surEchec: (p) => p.screenshot({ path: join(sortie, 'echec.png') }) }) });
	if (values.mode === 'film') await writeFile(join(sortie, 'reperes.json'), JSON.stringify(reperes, null, '\t'));
	console.log('Terminé, remise en état faite et contrôlée.');
}

/** --verifier-seulement : relit l'état du compte (langue, changements du scénario) sans jouer aucun geste du scénario. */
async function verifierSeulement() {
	console.log(`État du compte ${COMPTE.nom} pour ${id} (${locale}), sans rien tourner :`);
	await ensureSession(page, reglageLangue.url);
	const auRepos = await lireLangueCompte(page, reglageLangue);
	console.log(`  langue du compte : ${auRepos ? libelle(auRepos) : 'illisible'}`);
	if (auRepos !== 'fr') {
		const detail = auRepos ? `« ${libelle(auRepos)} » au repos, « ${libelle('fr')} » attendu (${reglageLangue.url})` : `illisible (${reglageLangue.url})`;
		// En anglais, la lecture bascule puis remet la langue : l'écart est corrigé en passant, et seulement signalé.
		if (langueCompte && auRepos === 'en') console.log(`  !! ${detail} : une commande précédente ne l'a pas remise ; elle le sera à la fin de cette lecture.`);
		else restes.push({ quoi: 'langue du compte', detail });
	}
	// En anglais, comme pour une prise : la langue du compte est basculée le temps de la lecture, puis remise.
	if (langueCompte) {
		console.log(`  (lecture en anglais : langue du compte basculée en « ${libelle(locale)} », puis remise en « ${libelle('fr')} »)`);
		await basculerLangue();
	} else {
		await naviguer(page, adresse);
		await ensureSession(page, adresse);
	}
	let jugement;
	try {
		jugement = await verifierLangue(page, { voulue: locale, temoins, attente: 30000, attenteTemoin: 8000 });
	} catch (error) {
		if (!(error instanceof LangueIncorrecte)) throw error;
		jugement = error.jugement;
	}
	console.log(`  langue de l'interface : ${resumerLangue(jugement)}${jugement.ok === false ? ` — ${NOMS_LANGUES[locale]} attendu` : ''}`);
	if (jugement.ok === false) {
		if (locale === 'fr') restes.push({ quoi: "langue de l'interface", detail: `${resumerLangue(jugement)} au lieu du français` });
		else code = 4;
		console.log('  changements non contrôlés : l’interface n’est pas dans la langue de la prise (un contrôle pourrait passer à tort).');
		return;
	}
	if (!scenario.changements.length) console.log('  aucun changement déclaré (changements) : rien d’autre à contrôler.');
	for (const r of await controlerChangements({ page, scenario, locale, jmap, log: (m) => console.log(m) })) {
		if (r.ok) console.log(`  ${r.changement.nom} : état de départ (contrôlé)`);
		else if (!r.verifie) {
			console.log(`  ${r.changement.nom} : contrôle impossible, état inconnu (${r.detail})`);
			code ||= 1;
		} else restes.push({ quoi: r.changement.nom, detail: `présent dans le compte (${r.detail})` });
	}
}

try {
	await (seulementVerifier ? verifierSeulement() : tourner());
} catch (error) {
	if (error instanceof RemiseEnEtatError) {
		// L'échec de la prise d'abord (s'il y en a un), puis la liste de ce qui n'a pas été remis.
		if (error.cause && !error.restes.some((r) => r.erreur === error.cause)) console.error(error.cause.message);
		restes.push(...error.restes);
		code = error.cause instanceof LangueIncorrecte ? 4 : 1;
		if (values.mode === 'film' && error.reperes) {
			await writeFile(join(sortie, 'reperes.json'), JSON.stringify(error.reperes, null, '\t'));
			console.error('Film complet, repères enregistrés : montage possible, une fois le compte vérifié et remis à la main.');
		}
	} else {
		console.error(error.message);
		code = error instanceof SessionExpiree ? 3 : error instanceof LangueIncorrecte ? 4 : 1;
	}
} finally {
	if (langueAremettre) {
		// La page des paramètres du compte répond parfois lentement : trois essais avant d'alerter, chacun dans
		// un onglet neuf (l'onglet du tournage, après une longue prise, restait parfois bloqué sur les paramètres).
		for (let essai = 1; essai <= 3; essai++) {
			try {
				const onglet = await context.newPage().catch(() => page);
				await changerLangue(onglet, { ...reglageLangue, de: locale, vers: 'fr', timeout: 60000 });
				console.log(`Compte Twake remis en ${NOMS_LANGUES.fr} (vérifié).`);
				break;
			} catch (error) {
				if (essai < 3) continue;
				restes.push({ quoi: 'langue du compte', detail: `toujours en « ${libelle(locale)} » : remettez « ${libelle('fr')} » à la main (${reglageLangue.url}). ${error.message.split('\n')[0]}` });
			}
		}
	}
	if (restes.length) {
		console.error(`\n!!! COMPTE ${COMPTE.nom.toUpperCase()} NON REMIS EN ÉTAT : vérifiez-le à la main avant toute autre commande.`);
		for (const r of restes) console.error(`    - ${r.quoi} : ${r.detail}`);
		console.error('');
		code = 2;
	} else if (seulementVerifier && code === 0) console.log('Compte dans son état de départ.');
	await context.close().catch(() => {});
	await stopProcess(xvfb);
}
process.exit(code);
