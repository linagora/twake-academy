// studio/bin/explorer.mjs
// Lecture seule : ouvre une application, enchaîne des clics de navigation, et après chacun enregistre
// une capture et l'arbre d'accessibilité (rôles, libellés, positions) pour écrire le scénario.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { adapterAuCompte } from '../lib/compte.mjs';
import { COMPTE, OUT_DIR } from '../lib/config.mjs';
import { fermerEcranSiEchec, startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, openBrowser } from '../lib/browser.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, clic: { type: 'string', multiple: true, default: [] }, sortie: { type: 'string', default: 'exploration' } } });
// Une adresse de l'instance de Michel (mmaudet-drive…) mène à celle du compte piloté.
const url = adapterAuCompte(positionals[0], COMPTE);
const dir = join(OUT_DIR, 'exploration', values.sortie, values.langue);
await mkdir(dir, { recursive: true });
const xvfb = await startXvfb();
const { context, page } = await openBrowser({ url, mode: 'tournage', locale: values.langue }).catch(fermerEcranSiEchec(xvfb));
const relever = async (n) => {
	await page.waitForTimeout(1200);
	await page.screenshot({ path: join(dir, `${String(n).padStart(2, '0')}.png`) });
	await writeFile(join(dir, `${String(n).padStart(2, '0')}.yml`), await page.locator('body').ariaSnapshot());
};
try {
	await ensureSession(page, url);
	await relever(0);
	for (const [i, clic] of values.clic.entries()) {
		const [role, ...nom] = clic.split(':');
		await page.getByRole(role, { name: nom.join(':'), exact: true }).first().click();
		await relever(i + 1);
	}
	console.log(`Relevés dans ${dir}`);
} finally {
	await context.close();
	await stopProcess(xvfb);
}
