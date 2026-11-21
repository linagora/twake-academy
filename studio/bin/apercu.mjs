// studio/bin/apercu.mjs
// Aperçus produit d'un module (apercus/<module>.yml) : chaque vue est capturée en plein écran, sans cadre ni flou,
// et enregistrée à côté de la page (src/content/docs/<langue>/<page>/<fichier>). Lecture seule : seuls des clics de
// navigation sont joués ; la langue du compte est remise en français à la fin si l'aperçu l'a changée.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { cssRetrait, loadApercu } from '../lib/apercu.mjs';
import { ensureSession, naviguer, openBrowser, SessionExpiree } from '../lib/browser.mjs';
import { SITE_DOCS } from '../lib/config.mjs';
import { startXvfb, stopProcess } from '../lib/display.mjs';
import { rectToBox } from '../lib/geometry.mjs';
import { changerLangue } from '../lib/langue.mjs';
import { localiser } from '../lib/scenario.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, vue: { type: 'string' } } });
const locale = values.langue;
const brut = await loadApercu(positionals[0]);
const apercu = localiser(brut, locale);
const vues = apercu.vues.filter((v) => !values.vue || v.fichier === values.vue);
if (!vues.length) throw new Error(`Vue inconnue : ${values.vue}`);
const dir = join(SITE_DOCS, locale, ...apercu.page.split('/'));
await mkdir(dir, { recursive: true });

const css = cssRetrait(apercu.retirer);
const initScript = `(() => {
	const style = document.createElement('style');
	style.textContent = ${JSON.stringify(css)};
	const poser = () => (document.head ?? document.documentElement).appendChild(style);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poser); else poser();
})()`;

const localiserCible = (page, { role, name, texte, exact = true }) => (role ? page.getByRole(role, { name, exact }) : page.getByText(texte, { exact })).first();

const xvfb = await startXvfb();
const { context, page } = await openBrowser({ url: vues[0].url, mode: 'tournage', locale, initScript });
// Les libellés { fr, en } de la langue du compte servent dans les deux sens : ils ne se traduisent pas.
const langueCompte = locale !== 'fr' && brut.langue_compte;
let code = 0;
try {
	await ensureSession(page, vues[0].url);
	if (langueCompte) await changerLangue(page, { ...langueCompte, de: 'fr', vers: locale });
	for (const vue of vues) {
		await naviguer(page, vue.url);
		await ensureSession(page, vue.url);
		for (const geste of vue.gestes) {
			const cible = localiserCible(page, geste.cible);
			await cible.waitFor({ state: 'visible', timeout: (geste.delai ?? 15) * 1000 });
			if (geste.action === 'cliquer') await cible.click();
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
			await changerLangue(page, { ...langueCompte, de: locale, vers: 'fr', timeout: 30000 });
		} catch (error) {
			console.error(`LANGUE DU COMPTE NON REMISE EN FRANÇAIS : vérifiez à la main. ${error.message}`);
			code = 2;
		}
	}
	await context.close();
	await stopProcess(xvfb);
}
process.exit(code);
