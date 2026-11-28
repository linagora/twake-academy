// Aperçus produit des pages module et de leurs diapos : captures plein écran, sans cadre ni flou.
// Les données réelles ne sont pas floutées mais retirées de l'affichage (`retirer`), et la vue montre des données de démo.
// Un fichier par module : apercus/<module>.yml.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { adapterAuCompte } from './compte.mjs';
import { COMPTE, SCREEN, STUDIO_DIR } from './config.mjs';
import { LANGUES, validerCible } from './cible.mjs';
import { ScenarioError } from './scenario.mjs';

export { ScenarioError };

// saisir : seulement dans un champ de recherche ou de filtre (rien n'est enregistré) ; touche : une touche (Escape…).
const GESTES = ['cliquer', 'attendre', 'survoler', 'saisir', 'touche'];

export function parseApercu(source) {
	const a = parse(source) ?? {};
	const erreurs = [];
	if (typeof a.id !== 'string' || !/^[a-z0-9-]+$/.test(a.id)) erreurs.push('id : nom du module attendu');
	if (typeof a.page !== 'string' || !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(a.page)) erreurs.push('page : chemin du dossier sous la langue attendu (modules/mail)');
	const selecteur = (s) => (typeof s === 'string' ? s.length > 0 : s !== null && typeof s === 'object' && LANGUES.every((l) => typeof s[l] === 'string' && s[l]));
	if (a.retirer !== undefined && !(Array.isArray(a.retirer) && a.retirer.every(selecteur))) erreurs.push('retirer : liste de sélecteurs CSS attendue (chacun texte ou { fr, en })');
	if (a.langue_compte !== undefined && !/^https:\/\//.test(a.langue_compte?.url ?? '')) erreurs.push('langue_compte.url : adresse https attendue');
	if (a.camera_factice !== undefined && !(typeof a.camera_factice === 'string' && /\.(mjpeg|y4m)$/.test(a.camera_factice))) erreurs.push('camera_factice : fichier .mjpeg ou .y4m attendu');
	// langue_temoins : libellés témoins de la langue en plus de ceux de l'application, comme dans un scénario.
	if (a.langue_temoins !== undefined) {
		if (!Array.isArray(a.langue_temoins) || !a.langue_temoins.length) erreurs.push('langue_temoins : liste de { fr: cible, en: cible } attendue');
		else a.langue_temoins.forEach((t, i) => LANGUES.filter((l) => t?.[l] !== undefined).forEach((l) => validerCible(t[l], `langue_temoins[${i}].${l}`, erreurs, { rect: false })));
	}
	if (!Array.isArray(a.vues) || !a.vues.length) erreurs.push('vues : au moins une vue');
	const vues = (Array.isArray(a.vues) ? a.vues : []).map((v, i) => {
		const chemin = `vues[${i}]`;
		if (typeof v?.fichier !== 'string' || !/^[a-z0-9-]+\.png$/.test(v.fichier)) erreurs.push(`${chemin}.fichier : nom-en-minuscules.png attendu`);
		const urls = typeof v?.url === 'object' && v.url !== null ? LANGUES.map((l) => v.url[l]) : [v?.url];
		if (!urls.every((u) => typeof u === 'string' && /^https:\/\//.test(u))) erreurs.push(`${chemin}.url : adresse https attendue (ou { fr, en })`);
		if (v?.pause !== undefined && !(typeof v.pause === 'number' && v.pause >= 0)) erreurs.push(`${chemin}.pause : secondes attendues`);
		if (v?.zone !== undefined) {
			const [x, y, l, h] = Array.isArray(v.zone) ? v.zone : [];
			const ok = v.zone.length === 4 && [x, y, l, h].every((n) => Number.isInteger(n) && n >= 0) && l > 0 && h > 0 && x + l <= SCREEN.width && y + h <= SCREEN.height;
			if (!ok) erreurs.push(`${chemin}.zone : [x, y, largeur, hauteur] dans l'écran ${SCREEN.width}×${SCREEN.height} attendu`);
		}
		const gestes = v?.gestes ?? [];
		if (!Array.isArray(gestes)) erreurs.push(`${chemin}.gestes : liste attendue`);
		else
			gestes.forEach((g, j) => {
				if (!GESTES.includes(g?.action)) erreurs.push(`${chemin}.gestes[${j}].action : ${GESTES.join(' ou ')} attendu`);
				if (g?.action === 'touche') {
					if (typeof g.touche !== 'string' || !g.touche) erreurs.push(`${chemin}.gestes[${j}].touche : nom de touche attendu (Escape…)`);
				} else validerCible(g?.cible, `${chemin}.gestes[${j}].cible`, erreurs, { rect: false }); // même syntaxe que le tournage (dans, index)
				if (g?.action === 'saisir' && !(typeof g.texte === 'string' || (g.texte && LANGUES.every((l) => typeof g.texte[l] === 'string')))) erreurs.push(`${chemin}.gestes[${j}].texte : texte attendu (ou { fr, en })`);
				// facultatif : geste ignoré si sa cible n'apparaît pas (une bulle « Nouveau » affichée une seule fois).
				if (g?.facultatif !== undefined && typeof g.facultatif !== 'boolean') erreurs.push(`${chemin}.gestes[${j}].facultatif : true ou false attendu`);
				// force : clic même si un élément transparent le recouvre (barre d'outils d'un message survolé).
				if (g?.force !== undefined && typeof g.force !== 'boolean') erreurs.push(`${chemin}.gestes[${j}].force : true ou false attendu`);
			});
		// retirer propre à la vue : appliqué après la navigation, en plus du retrait commun.
		if (v?.retirer !== undefined && !(Array.isArray(v.retirer) && v.retirer.every(selecteur))) erreurs.push(`${chemin}.retirer : liste de sélecteurs CSS attendue`);
		// style propre à la vue : CSS ajouté après la navigation (par exemple, vider l'affichage d'un champ qui contient un jeton).
		if (v?.style !== undefined && !(typeof v.style === 'string' && v.style.trim())) erreurs.push(`${chemin}.style : feuille de style CSS attendue`);
		return { pause: 2, retirer: [], ...v, gestes: Array.isArray(gestes) ? gestes : [] };
	});
	const fichiers = vues.map((v) => v.fichier);
	for (const f of new Set(fichiers.filter((f, i) => fichiers.indexOf(f) !== i))) erreurs.push(`vues : fichier « ${f} » en double`);
	if (erreurs.length) throw new ScenarioError(erreurs);
	return { ...a, retirer: a.retirer ?? [], langue_temoins: a.langue_temoins ?? [], vues };
}

/** Feuille de style qui retire les éléments désignés de l'affichage. */
export { cssRetrait } from './overlay.mjs';

/** Aperçu adapté au compte piloté (STUDIO_COMPTE) : adresses de son instance, identifiants de ses données de démo. */
export async function loadApercu(id, compte = COMPTE) {
	return adapterAuCompte(parseApercu(await readFile(join(STUDIO_DIR, 'apercus', `${id}.yml`), 'utf8')), compte);
}
