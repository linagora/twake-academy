// Joue un scénario dans la page : répétition (sans sortie), captures (PNG recadrés) ou film (repères pour le montage).
// La remise en état s'exécute toujours, même après un échec ou un abandon.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { SCREEN } from './config.mjs';
import { captureClip, centre, cursorPath, moveDuration, rectToBox } from './geometry.mjs';
import { appelerJmap, garderEnvoi, garderReponseAutomatique, suivreJmap } from './jmap.mjs';
import { localiser } from './scenario.mjs';

export class RemiseEnEtatError extends Error {
	constructor(cause, premiere) {
		super(`REMISE EN ÉTAT ÉCHOUÉE : vérifiez le compte à la main. ${cause.message}`, { cause: premiere ?? cause });
		this.remise = cause;
	}
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secondes = () => performance.now() / 1000;

// Les applications ouvertes dans la coquille Twake (Visio, Docs, Grist…) s'affichent dans un cadre (iframe) :
// la cible est cherchée dans la page et dans chacun de ses cadres.
function localiserDans(cadre, cible) {
	const exact = cible.exact ?? true;
	// « dans » délimite la recherche à un conteneur : deux boutons « Choisir une date », l'un dans « Début : », l'autre dans « Fin : ».
	const racine = cible.dans ? cadre.getByRole(cible.dans.role, { name: cible.dans.name, exact: true }) : cadre;
	return cible.role ? racine.getByRole(cible.role, { name: cible.name, exact }) : racine.getByText(cible.texte, { exact });
}

async function visiblesDans(page, cible) {
	for (const cadre of page.frames()) {
		const visibles = [];
		for (const l of await localiserDans(cadre, cible).all().catch(() => [])) if (await l.isVisible().catch(() => false)) visibles.push(l);
		if (visibles.length) return visibles;
	}
	return [];
}

async function trouver(page, cible, timeout) {
	if (cible.rect) return { box: rectToBox(cible.rect) };
	const nom = (cible.role ? `${cible.role} « ${cible.name} »` : `texte « ${cible.texte} »`) + (cible.dans ? ` dans ${cible.dans.role} « ${cible.dans.name} »` : '');
	const fin = Date.now() + timeout;
	let visibles = await visiblesDans(page, cible);
	while (!visibles.length) {
		if (Date.now() > fin) throw new Error(`Cible introuvable : ${nom}`);
		await sleep(250);
		visibles = await visiblesDans(page, cible);
	}
	if (visibles.length > 1) throw new Error(`Cible ambiguë : ${visibles.length} éléments ${nom}`);
	// Cible plus bas dans une longue liste : on la fait défiler au centre de l'écran, pour que ce qui
	// l'entoure reste visible (sans effet si elle est déjà entièrement à l'écran).
	await visibles[0].evaluate((el) => {
		const r = el.getBoundingClientRect();
		if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center' });
	}).catch(() => {});
	return { locator: visibles[0], box: await visibles[0].boundingBox() };
}

/** La cible est-elle affichée maintenant (sans attendre) ? */
async function visible(page, cible) {
	if (cible.rect) return true; // un rectangle est toujours « affiché »
	return (await visiblesDans(page, cible)).length > 0;
}

export async function masquer(page, masques, timeout) {
	const boxes = [];
	for (const m of masques) {
		if (m.css) continue; // suivi dans la page par le calque, image par image
		if (m.rect) boxes.push(rectToBox(m.rect));
		else {
			const loc = m.role ? page.getByRole(m.role, { name: m.name, exact: m.exact ?? true }) : page.getByText(m.texte, { exact: m.exact ?? true });
			// Une zone peut quitter la page entre sa détection et sa mesure : on l'ignore au lieu d'attendre 30 s.
			for (const l of await loc.all()) if (await l.isVisible()) boxes.push(await l.boundingBox({ timeout: 500 }).catch(() => null));
		}
	}
	const css = masques.filter((m) => m.css).map((m) => (m.sauf ? { css: m.css, sauf: m.sauf } : m.css));
	await page.evaluate(([b, c]) => { window.__kb?.setMasks(b); window.__kb?.setSelectors(c); }, [boxes.filter(Boolean), css]);
}

async function deplacer(page, from, to, fluide) {
	if (!fluide) {
		await page.mouse.move(to.x, to.y);
		return to;
	}
	const duree = moveDuration(from, to);
	const n = Math.max(2, Math.round(duree / 16));
	for (const p of cursorPath(from, to, n)) {
		await page.mouse.move(p.x, p.y);
		await sleep(duree / n);
	}
	return to;
}

async function executer(page, e, { timeout, fluide, position, jmap }) {
	if (e.action === 'jmap') {
		await appelerJmap(page, jmap, e);
		return { position };
	}
	if (e.si && !(await visible(page, e.si))) return { position };
	if (e.action === 'verifier' && e.absent) {
		if (await visible(page, e.cible)) throw new Error(`Vérification échouée : ${e.cible.role ? `${e.cible.role} « ${e.cible.name} »` : `texte « ${e.cible.texte} »`} ne devrait pas être affiché`);
		return { position };
	}
	const trouve = e.cible ? await trouver(page, e.cible, e.delai ? e.delai * 1000 : timeout) : undefined;
	let pos = position;
	switch (e.action) {
		case 'cliquer':
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			await page.mouse.click(pos.x, pos.y);
			break;
		case 'montrer':
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			break;
		case 'saisir':
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			await page.mouse.click(pos.x, pos.y);
			// Champ date ou heure : Ctrl+A y sélectionne toute la page et la frappe dépend du format local ; on le remplit.
			if (trouve.locator && ['date', 'time'].includes(await trouve.locator.evaluate((el) => el.type))) {
				await trouve.locator.fill(e.texte);
				await trouve.locator.blur(); // sinon le dernier segment (l'année) reste surligné
				break;
			}
			await page.keyboard.press('ControlOrMeta+A');
			await page.keyboard.type(e.texte, { delay: fluide ? 45 : 0 });
			break;
		case 'cocher':
			// Ne clique que si l'état diffère : une remise en état jouée avant l'activation ne doit pas activer.
			if (!trouve.locator) throw new Error('cocher demande une cible par rôle ou par texte, pas un rectangle');
			if ((await trouve.locator.isChecked()) !== e.coche) {
				pos = await deplacer(page, pos, centre(trouve.box), fluide);
				await page.mouse.click(pos.x, pos.y);
			}
			break;
		case 'vider':
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			await page.mouse.click(pos.x, pos.y);
			await page.keyboard.press('ControlOrMeta+A');
			await page.keyboard.press('Backspace');
			break;
		case 'touche':
			await page.keyboard.press(e.touche);
			break;
		case 'attendre':
			if (!trouve) await sleep(e.secondes * 1000);
			break;
		case 'verifier':
			if (!trouve.locator) throw new Error('verifier demande une cible par rôle ou par texte, pas un rectangle');
			if (e.coche !== undefined && (await trouve.locator.isChecked()) !== e.coche)
				throw new Error(`Vérification échouée : ${e.cible.name ?? e.cible.texte} devrait être ${e.coche ? 'activé' : 'désactivé'}`);
			break;
	}
	return { box: trouve?.box, position: pos };
}

export async function runScenario({ page, scenario, locale, mode, recorder, durees = {}, captureDir, signal, timeout = 10000, log = console.log, surEchec }) {
	const s = localiser(scenario, locale);
	const fluide = mode === 'film';
	const reperes = { scenario: s.id, locale, ecran: SCREEN, etapes: [] };
	const jmap = suivreJmap(page);
	const gardes = [s.garde_reponse_automatique && (await garderReponseAutomatique(page)), s.garde_envoi && (await garderEnvoi(page))].filter(Boolean);
	const garde = gardes.length ? { verifier: () => gardes.forEach((g) => g.verifier()), retirer: () => Promise.all(gardes.map((g) => g.retirer())) } : undefined;
	let position = { x: SCREEN.width / 2, y: SCREEN.height / 2 };
	let premiere;
	// Les zones floutées suivent la page pendant tout le scénario : un contenu réel qui apparaît
	// après un geste (page des profils, nouvelle liste) est flouté sans attendre la fin de l'étape.
	let suivre = false;
	let suivi;
	try {
		for (const e of s.preparation) {
			signal?.throwIfAborted();
			({ position } = await executer(page, e, { timeout, fluide: false, position }));
		}
		await masquer(page, s.masques, timeout);
		suivre = true;
		suivi = (async () => {
			while (suivre) {
				await masquer(page, s.masques, timeout).catch(() => {});
				await sleep(200);
			}
		})();
		if (mode === 'captures') await mkdir(captureDir, { recursive: true });
		if (mode === 'film') {
			// Pré-roulement : l'écran virtuel affiche l'état de Chromium avec un léger retard ; on laisse le flou
			// se dessiner avant la première image filmée (sinon la page fraîchement chargée apparaît en clair).
			await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
			await sleep(500);
			await masquer(page, s.masques, timeout);
		}
		const t0 = mode === 'film' ? (await recorder.start()) / 1000 : secondes();
		let numero = 0;
		for (const e of s.etapes) {
			signal?.throwIfAborted();
			if (!e.suite) numero++; // un geste « suite » prolonge l'étape précédente (même numéro)
			const debut = secondes() - t0;
			log(`  ${numero}. ${e.titre}`);
			const capturer = async () => {
				// Après le geste, la cible a pu disparaître (bouton qui ferme sa fenêtre) : rien à encadrer.
				const aEncadrer = e.capture.encadre ?? e.cible;
				const trouvee = aEncadrer ? await trouver(page, aEncadrer, e.capture.apres ? 1000 : e.delai ? e.delai * 1000 : timeout).catch((error) => { if (e.capture.apres) return null; throw error; }) : null;
				const cibleBox = trouvee?.box ?? null;
				await page.evaluate((b) => { window.__kb?.highlight(b); window.__kb?.cursor(false); }, cibleBox);
				await sleep(300);
				await masquer(page, s.masques, timeout);
				let cadre = cibleBox;
				if (e.capture.englobe) {
					const boxes = [];
					for (const c of e.capture.englobe) boxes.push((await trouver(page, c, timeout)).box);
					const x = Math.min(...boxes.map((b) => b.x));
					const y = Math.min(...boxes.map((b) => b.y));
					cadre = { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
				}
				if (!e.capture.zone && !cadre) throw new Error(`Capture ${e.capture.fichier} : la cible a disparu après le geste, donner une zone ou englobe`);
				const clip = e.capture.zone ? rectToBox(e.capture.zone) : captureClip(cadre, { marge: e.capture.marge ?? 24, ecran: SCREEN });
				const png = await page.screenshot({ clip });
				await sharp(png).png({ compressionLevel: 9 }).toFile(join(captureDir, e.capture.fichier));
				await page.evaluate(() => { window.__kb?.highlight(null); window.__kb?.cursor(true); });
			};
			const photographier = mode === 'captures' && e.capture;
			// capture.apres : l'image montre le résultat du geste (champ rempli, interrupteur activé).
			if (photographier && !e.capture.apres) await capturer();
			const r = await executer(page, e, { timeout, fluide, position });
			recorder?.verifier?.(); // enregistrement planté : inutile de continuer la prise
			garde?.verifier();
			position = r.position;
			await masquer(page, s.masques, timeout);
			if (photographier && e.capture.apres) {
				await sleep(400);
				await capturer();
			}
			if (mode === 'film') {
				const minimum = Math.max(e.duree, (durees[e.id] ?? 0) + 0.6);
				const reste = minimum - (secondes() - t0 - debut);
				if (reste > 0) await sleep(reste * 1000);
			} else await sleep(mode === 'captures' ? 400 : 150);
			reperes.etapes.push({ id: e.id, numero, zoom: e.zoom, titre: e.titre, voix: e.voix, debut, fin: secondes() - t0, cible: r.box });
		}
		garde?.verifier();
	} catch (error) {
		premiere = error;
		// Écran au moment de l'échec, masques actifs, avant que la remise en état ne le change.
		await surEchec?.(page).catch(() => {});
	} finally {
		suivre = false;
		await suivi;
		if (recorder?.actif) {
			try {
				await recorder.stop();
			} catch (error) {
				premiere ??= error; // film inutilisable : la prise échoue (la remise en état s'exécute quand même)
			}
		}
	}
	try {
		for (const e of s.remise_en_etat) {
			try {
				({ position } = await executer(page, e, { timeout, fluide: false, position, jmap }));
			} catch (error) {
				if (!e.facultatif) throw error;
				log(`  remise : étape facultative en échec (${error.message.split('\n')[0]}), on continue`);
			}
		}
	} catch (error) {
		throw new RemiseEnEtatError(error, premiere);
	}
	await garde?.retirer();
	if (premiere) throw premiere;
	return reperes;
}
