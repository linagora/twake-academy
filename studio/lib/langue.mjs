// Langue du compte Twake : Mail suit la langue réglée dans les paramètres Twake, pas celle du navigateur.
// Le tournage anglais bascule le compte en anglais, puis le ramène au français (accord de Michel).
// La liste des langues est un composant en texte simple (pas de rôle « option ») : on clique sur les libellés.
import { naviguer } from './browser.mjs';

export async function changerLangue(page, { url, libelles, de, vers, timeout = 15000 }) {
	await naviguer(page, url);
	const actuelle = page.getByText(libelles[de], { exact: true }).first();
	const voulue = page.getByText(libelles[vers], { exact: true }).first();
	await actuelle.or(voulue).waitFor({ state: 'visible', timeout });
	if (await voulue.isVisible()) return; // déjà dans la langue voulue (bascule précédente qui n'a pas pris)
	await actuelle.click();
	await page.getByText(libelles[vers], { exact: true }).last().click({ timeout });
	await page.waitForTimeout(1500); // enregistrement côté serveur, puis rechargement de la page
	await naviguer(page, url);
	try {
		await page.getByText(libelles[vers], { exact: true }).first().waitFor({ state: 'visible', timeout });
	} catch {
		throw new Error(`La langue du compte n'est pas passée à « ${libelles[vers]} » (${url}).`);
	}
}
