// studio/bin/apercu.mjs
// Aperçus produit d'un module (apercus/<module>.yml) : chaque vue est capturée en plein écran, sans cadre ni flou,
// et enregistrée à côté de la page (src/content/docs/<langue>/<page>/<fichier>). Lecture seule : seuls des clics de
// navigation sont joués ; la langue du compte est remise en français à la fin si l'aperçu l'a changée.
// --sortie <dossier> : captures enregistrées dans ce dossier plutôt qu'à côté de la page (essai, preuve).
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { loadApercu } from '../lib/apercu.mjs';
import { cssRetrait, retraitScript } from '../lib/overlay.mjs';
import { ensureSession, naviguer, openBrowser, SessionExpiree } from '../lib/browser.mjs';
import { SITE_DOCS, STUDIO_DIR } from '../lib/config.mjs';
import { fermerEcranSiEchec, startXvfb, stopProcess } from '../lib/display.mjs';
import { rectToBox } from '../lib/geometry.mjs';
import { changerLangue } from '../lib/langue.mjs';
import { localiser } from '../lib/scenario.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, vue: { type: 'string', multiple: true }, sortie: { type: 'string' } } });
const locale = values.langue;
const brut = await loadApercu(positionals[0]);
const apercu = localiser(brut, locale);
const vues = apercu.vues.filter((v) => !values.vue || values.vue.includes(v.fichier));
if (!vues.length || (values.vue && vues.length !== values.vue.length)) throw new Error(`Vue inconnue : ${values.vue}`);
const dir = values.sortie ? resolve(values.sortie) : join(SITE_DOCS, locale, ...apercu.page.split('/'));
await mkdir(dir, { recursive: true });

const initScript = retraitScript(apercu.retirer);

const dansCadre = (cadre, { role, name, texte, css, exact = true }) => (css ? cadre.locator(css) : role ? cadre.getByRole(role, { name, exact }) : cadre.getByText(texte, { exact })).first();

/** Cible visible dans la page ou dans un de ses cadres (l'éditeur d'OnlyOffice est un iframe) ; null après le délai. */
async function trouver(page, cible, delai) {
	const fin = Date.now() + delai * 1000;
	do {
		for (const cadre of page.frames()) {
			const loc = dansCadre(cadre, cible);
			if (await loc.isVisible().catch(() => false)) return loc;
		}
		await page.waitForTimeout(500);
	} while (Date.now() < fin);
	return null;
}

const xvfb = await startXvfb();
// Webcam factice (Visio), comme pour les tournages.
const argsExtra = apercu.camera_factice ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${join(STUDIO_DIR, apercu.camera_factice)}`] : [];
const { context, page } = await openBrowser({ url: vues[0].url, mode: 'tournage', locale, initScript, argsExtra }).catch(fermerEcranSiEchec(xvfb));
// Les libellés { fr, en } de la langue du compte servent dans les deux sens : ils ne se traduisent pas.
const langueCompte = locale !== 'fr' && brut.langue_compte;
let code = 0;
try {
	await ensureSession(page, vues[0].url);
	if (langueCompte) await changerLangue(page, { ...langueCompte, de: 'fr', vers: locale, timeout: 60000 });
	for (const vue of vues) {
		// Chaque vue part d'une page neuve : sans cela, une adresse identique ou qui ne diffère que par son ancre (#)
		// garderait le menu ouvert ou le document affiché par la vue précédente.
		if (vue !== vues[0]) await page.goto('about:blank');
		await naviguer(page, vue.url);
		await ensureSession(page, vue.url);
		if (vue.retirer.length) await page.addStyleTag({ content: cssRetrait(vue.retirer) });
		if (vue.style) await page.addStyleTag({ content: vue.style });
		for (const geste of vue.gestes) {
			if (geste.action === 'touche') {
				await page.keyboard.press(geste.touche);
				await page.waitForTimeout(800);
				continue;
			}
			const cible = await trouver(page, geste.cible, geste.delai ?? 15);
			if (!cible) {
				if (geste.facultatif) continue;
				throw new Error(`Cible introuvable : ${JSON.stringify(geste.cible)}`);
			}
			if (geste.action === 'cliquer') await cible.click({ force: geste.force === true });
			else if (geste.action === 'survoler') await cible.hover();
			else if (geste.action === 'saisir') await cible.pressSequentially(geste.texte, { delay: 60 });
			if (geste.action !== 'attendre') await page.waitForTimeout(geste.apres ?? 800);
		}
		await page.waitForTimeout(vue.pause * 1000);
		const image = await page.screenshot(vue.zone ? { clip: rectToBox(vue.zone) } : {});
		const fichier = join(dir, vue.fichier);
		await sharp(image).png({ compressionLevel: 9 }).toFile(fichier);
		console.log(`Aperçu : ${fichier}`);
	}
} catch (error) {
	console.error(error.message);
	code = error instanceof SessionExpiree ? 3 : 1;
} finally {
	if (langueCompte) {
		try {
			await changerLangue(page, { ...langueCompte, de: locale, vers: 'fr', timeout: 60000 });
		} catch (error) {
			console.error(`LANGUE DU COMPTE NON REMISE EN FRANÇAIS : vérifiez à la main. ${error.message}`);
			code = 2;
		}
	}
	await context.close();
	await stopProcess(xvfb);
}
process.exit(code);
