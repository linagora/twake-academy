// Joue un scénario dans la page : répétition (sans sortie), captures (PNG recadrés) ou film (repères pour le montage).
// La remise en état s'exécute toujours, même après un échec ou un abandon ; les changements déclarés (changements) sont
// ensuite défaits puis contrôlés, et tout ce qui n'a pas été remis est nommé dans RemiseEnEtatError.
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { ensureSession, naviguer } from './browser.mjs';
import { choisir, decrire, localiserCible } from './cible.mjs';
import { SCREEN, STUDIO_DIR } from './config.mjs';
import { captureClip, centre, cursorPath, moveDuration, rectToBox } from './geometry.mjs';
import { appelerJmap, garderEnvoi, garderMessagesChat, garderReponseAutomatique, suivreJmap } from './jmap.mjs';
import { localiser } from './scenario.mjs';

/**
 * Le compte n'est pas revenu à son état de départ. restes : [{ quoi, detail }], un par chose non remise (geste de la
 * remise en état en échec, changement encore présent, langue du compte), pour le dire précisément.
 */
export class RemiseEnEtatError extends Error {
	constructor(restes, premiere) {
		const liste = Array.isArray(restes) ? restes : [{ quoi: 'remise en état', detail: restes.message }];
		super(`REMISE EN ÉTAT ÉCHOUÉE : vérifiez le compte à la main.\n${liste.map((r) => `    - ${r.quoi} : ${r.detail}`).join('\n')}`, { cause: premiere ?? liste[0]?.erreur });
		this.restes = liste;
	}
}

/** Une vérification (verifier, controle JMAP) a constaté un état inattendu : ce n'est pas une cible introuvable. */
export class VerificationEchouee extends Error {}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secondes = () => performance.now() / 1000;
const premiereLigne = (error) => String(error?.message ?? error).split('\n')[0];

// Les applications ouvertes dans la coquille Twake (Visio, Docs, Grist…) s'affichent dans un cadre (iframe) :
// la cible est cherchée dans la page, puis dans chacun de ses cadres ; on garde le premier qui en montre.
async function visiblesDans(page, cible) {
	for (const cadre of page.frames()) {
		const visibles = [];
		for (const l of await localiserCible(cadre, cible).all().catch(() => [])) if (await l.isVisible().catch(() => false)) visibles.push(l);
		if (visibles.length) return visibles;
	}
	return [];
}

async function trouver(page, cible, timeout) {
	if (cible.rect) return { box: rectToBox(cible.rect) };
	const fin = Date.now() + timeout;
	let visibles = await visiblesDans(page, cible);
	let element = choisir(visibles, cible);
	while (!element) {
		// Plusieurs éléments sans index : le scénario doit préciser lequel (attendre n'y changerait rien).
		if (cible.index === undefined && visibles.length > 1) throw new Error(`Cible ambiguë : ${visibles.length} éléments ${decrire(cible)} (préciser dans: ou index:)`);
		if (Date.now() > fin) throw new Error(`Cible introuvable : ${decrire(cible)}${cible.index !== undefined && visibles.length ? ` (${visibles.length} élément(s) visible(s))` : ''}`);
		await sleep(250);
		visibles = await visiblesDans(page, cible);
		element = choisir(visibles, cible);
	}
	// Cible plus bas dans une longue liste : on la fait défiler au centre de l'écran, pour que ce qui
	// l'entoure reste visible (sans effet si elle est déjà entièrement à l'écran). Cible coupée par le bord d'un panneau
	// qui défile (bouton en bas d'un panneau latéral) : le panneau défile juste assez pour la montrer en entier.
	await element.evaluate((el) => {
		const r = el.getBoundingClientRect();
		if (r.top < 0 || r.bottom > innerHeight) return el.scrollIntoView({ block: 'center' });
		for (let p = el.parentElement; p; p = p.parentElement) {
			if (!/(auto|scroll)/.test(getComputedStyle(p).overflowY) || p.scrollHeight <= p.clientHeight) continue;
			const c = p.getBoundingClientRect();
			if (r.top < c.top || r.bottom > c.bottom) el.scrollIntoView({ block: 'nearest' });
			return;
		}
	}).catch(() => {});
	return { locator: element, box: await boiteStable(element) };
}

/**
 * Position de l'élément une fois immobile : un menu ou une fenêtre qui s'ouvre en glissant ou en grandissant, mesuré
 * pendant son animation, recevait le clic à une place où se trouvait un autre élément (« Signaler le salon » au lieu de
 * « Infos du groupe » dans Twake Chat, contrôle du 2026-11-30). Deux mesures égales à 80 ms d'écart, 1,5 s au plus.
 */
export async function boiteStable(element, { pas = 80, max = 1500 } = {}) {
	let box = await element.boundingBox();
	for (const fin = Date.now() + max; box && Date.now() < fin; ) {
		await sleep(pas);
		const suivante = await element.boundingBox();
		if (!suivante) return box;
		if (['x', 'y', 'width', 'height'].every((k) => Math.abs(suivante[k] - box[k]) < 1)) return suivante;
		box = suivante;
	}
	return box;
}

/** La cible est-elle affichée maintenant (sans attendre) ? */
async function visible(page, cible) {
	if (cible.rect) return true; // un rectangle est toujours « affiché »
	const visibles = await visiblesDans(page, cible);
	return cible.index === undefined ? visibles.length > 0 : choisir(visibles, cible) !== null;
}

/** Masques css suivis par le calque dans la page, image par image (sans dans ni index : ceux-là, le studio les mesure). */
export const masquesCalque = (masques) => masques.filter((m) => m.css !== undefined && m.dans === undefined && m.index === undefined).map((m) => (m.sauf ? { css: m.css, sauf: m.sauf } : m.css));

export async function masquer(page, masques, timeout) {
	const boxes = [];
	for (const m of masques) {
		if (m.rect) boxes.push(rectToBox(m.rect));
		else if (m.css === undefined || m.dans !== undefined || m.index !== undefined) {
			const visibles = await visiblesDans(page, m);
			// Une zone peut quitter la page entre sa détection et sa mesure : on l'ignore au lieu d'attendre 30 s.
			for (const l of m.index === undefined ? visibles : [choisir(visibles, m)].filter(Boolean)) boxes.push(await l.boundingBox({ timeout: 500 }).catch(() => null));
		}
	}
	const appliquer = () => page.evaluate(([b, c]) => { window.__kb?.setMasks(b); window.__kb?.setSelectors(c); }, [boxes.filter(Boolean), masquesCalque(masques)]);
	await appliquer().catch(async (error) => {
		// Le geste a ouvert une autre page (lien vers une autre application) : les masques s'appliquent à la nouvelle page.
		if (!/Execution context was destroyed|navigat/i.test(error.message)) throw error;
		await page.waitForLoadState('domcontentloaded').catch(() => {});
		await appliquer();
	});
}

// Le curseur dessiné de la page principale est placé à chaque pas : au-dessus d'un cadre, la page ne reçoit pas le mouvement.
const placer = (page, p) => page.evaluate(([x, y]) => window.__kb?.pointer?.(x, y), [p.x, p.y]).catch(() => {});

async function deplacer(page, from, to, fluide) {
	if (!fluide) {
		await page.mouse.move(to.x, to.y);
		await placer(page, to);
		return to;
	}
	const duree = moveDuration(from, to);
	const n = Math.max(2, Math.round(duree / 16));
	for (const p of cursorPath(from, to, n)) {
		await page.mouse.move(p.x, p.y);
		await placer(page, p);
		await sleep(duree / n);
	}
	return to;
}

async function executer(page, e, { timeout, fluide, position, jmap, url }) {
	// `si` vaut pour toute action, `aller` et `jmap` compris.
	if (e.si && !(await visible(page, e.si))) return { position };
	if (e.action === 'jmap') {
		// La session JMAP est relevée sur les requêtes de l'application : on lui laisse le temps d'en faire une.
		for (const fin = Date.now() + timeout; !(jmap?.url && jmap?.compte) && Date.now() < fin; ) await sleep(250);
		try {
			await appelerJmap(page, jmap ?? {}, e);
		} catch (error) {
			throw /^Contrôle JMAP/.test(error.message) ? new VerificationEchouee(error.message) : error;
		}
		return { position };
	}
	if (e.action === 'aller') {
		const adresse = e.url ?? url;
		await naviguer(page, adresse);
		await ensureSession(page, adresse);
		return { position };
	}
	if (e.action === 'verifier' && e.absent) {
		if (await visible(page, e.cible)) throw new VerificationEchouee(`Vérification échouée : ${decrire(e.cible)} ne devrait pas être affiché`);
		return { position };
	}
	const trouve = e.cible ? await trouver(page, e.cible, e.delai ? e.delai * 1000 : timeout) : undefined;
	let pos = position;
	switch (e.action) {
		case 'cliquer': {
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			// fichiers : le clic ouvre le sélecteur de fichiers du système, servi par Playwright (rien ne s'affiche à l'écran).
			const choix = e.fichiers ? page.waitForEvent('filechooser', { timeout }) : null;
			choix?.catch(() => {});
			// modificateurs : touches tenues pendant le clic (Ctrl+clic), relâchées même si le clic échoue.
			for (const m of e.modificateurs ?? []) await page.keyboard.down(m);
			try {
				if (e.double) await page.mouse.dblclick(pos.x, pos.y);
				else await page.mouse.click(pos.x, pos.y);
			} finally {
				for (const m of [...(e.modificateurs ?? [])].reverse()) await page.keyboard.up(m);
			}
			if (choix) await (await choix).setFiles(e.fichiers.map((f) => resolve(STUDIO_DIR, f)));
			break;
		}
		case 'montrer':
		case 'survoler':
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			break;
		case 'saisir':
			// Sans cible : ni clic ni sélection, la frappe arrive là où est déjà le curseur (menu « / » de Docs ouvert par la
			// frappe précédente, qu'un clic refermerait).
			if (trouve) {
				pos = await deplacer(page, pos, centre(trouve.box), fluide);
				await page.mouse.click(pos.x, pos.y);
				// Champ date ou heure : Ctrl+A y sélectionne toute la page et la frappe dépend du format local ; on le remplit.
				if (trouve.locator && ['date', 'time'].includes(await trouve.locator.evaluate((el) => el.type))) {
					await trouve.locator.fill(e.texte);
					await trouve.locator.blur(); // sinon le dernier segment (l'année) reste surligné
					break;
				}
				// ajouter : le texte s'insère là où le clic a posé le curseur, sans remplacer le contenu du champ (réponse écrite
				// au-dessus du message cité).
				if (!e.ajouter) await page.keyboard.press('ControlOrMeta+A');
			}
			// coller : le texte arrive d'un coup, comme collé. Un champ de destinataire ne cherche alors que l'adresse
			// complète : aucune suggestion intermédiaire (vraies personnes de l'annuaire) ne s'affiche lettre après lettre.
			if (e.coller) await page.keyboard.insertText(e.texte);
			else await page.keyboard.type(e.texte, { delay: fluide ? 45 : 0 });
			break;
		case 'cocher':
			// Ne clique que si l'état diffère : une remise en état jouée avant l'activation ne doit pas activer.
			if (!trouve.locator) throw new Error('cocher demande une cible par rôle, texte ou css, pas un rectangle');
			if ((await trouve.locator.isChecked()) !== e.coche) {
				pos = await deplacer(page, pos, centre(trouve.box), fluide);
				await page.mouse.click(pos.x, pos.y);
			}
			break;
		case 'choisir':
			// Liste déroulante native : un clic l'ouvrirait hors de la page (ni filmée proprement ni pilotable) ; le curseur
			// y va, puis l'option est choisie par son libellé, avec les événements que l'application attend.
			if (!trouve.locator) throw new Error('choisir demande une cible par rôle, texte ou css, pas un rectangle');
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			await trouve.locator.selectOption({ label: e.option }, { timeout });
			break;
		case 'deposer': {
			// Envoi d'un fichier : clic sur le bouton ou la zone d'envoi ; la fenêtre de choix du système, interceptée, reçoit
			// le fichier (chemin depuis studio/) sans s'afficher.
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			const fenetre = page.waitForEvent('filechooser', { timeout });
			await page.mouse.click(pos.x, pos.y);
			await (await fenetre).setFiles(join(STUDIO_DIR, e.fichier));
			break;
		}
		case 'glisser': {
			// Arrivée cherchée après le départ (la recherche fait défiler une cible hors de l'écran), puis les trois
			// mesurées de nouveau, une fois tout défilement fini : le point de départ et celui d'arrivée sont cohérents.
			const arrivee = await trouver(page, e.vers, timeout);
			const niveau = e.hauteur ? await trouver(page, e.hauteur, timeout) : null;
			const mesurer = async (t) => (t.locator ? await t.locator.boundingBox() : t.box);
			const [depart, vers, haut] = [await mesurer(trouve), await mesurer(arrivee), niveau && (await mesurer(niveau))];
			if (!depart || !vers || (niveau && !haut)) throw new Error(`glisser : départ ou arrivée sans position (${decrire(e.cible)} → ${decrire(e.vers)})`);
			const de = centre(depart);
			const a = { x: centre(vers).x, y: haut ? centre(haut).y : centre(vers).y };
			for (const p of [de, a]) if (p.x < 0 || p.y < 0 || p.x > SCREEN.width || p.y > SCREEN.height) throw new Error(`glisser : point hors de l'écran (${Math.round(p.x)}, ${Math.round(p.y)})`);
			pos = await deplacer(page, pos, de, fluide);
			await page.mouse.down();
			await sleep(fluide ? 300 : 150);
			// Pas à pas, même en répétition : la grille d'un agenda ne suit un glisser qu'à travers des mouvements successifs.
			const n = Math.max(12, Math.round(moveDuration(de, a) / 40));
			for (const p of cursorPath(de, a, n)) {
				await page.mouse.move(p.x, p.y);
				await placer(page, p);
				await sleep(fluide ? moveDuration(de, a) / n : 30);
			}
			await sleep(fluide ? 400 : 200);
			await page.mouse.up();
			pos = a;
			// Zoom du film : le trajet entier, de l'élément pris à l'endroit où il est lâché.
			const x = Math.min(depart.x, a.x - depart.width / 2);
			const y = Math.min(depart.y, a.y - depart.height / 2);
			return { box: { x, y, width: Math.max(depart.x + depart.width, a.x + depart.width / 2) - x, height: Math.max(depart.y + depart.height, a.y + depart.height / 2) - y }, position: pos };
		}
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
			if (!trouve.locator) throw new Error('verifier demande une cible par rôle, texte ou css, pas un rectangle');
			if (e.coche !== undefined && (await trouve.locator.isChecked()) !== e.coche)
				throw new VerificationEchouee(`Vérification échouée : ${decrire(e.cible)} devrait être ${e.coche ? 'activé' : 'désactivé'}`);
			break;
	}
	return { box: trouve?.box, position: pos };
}

const nomGeste = (e) => `${e.action}${e.cible ? ` ${decrire(e.cible)}` : e.touche ? ` ${e.touche}` : e.url ? ` ${e.url}` : ''}`;

/** Gestes joués à la suite ; un geste facultatif en échec est noté et la suite continue. Rend la position du curseur. */
async function jouer(page, gestes, ctx, { chemin, log }) {
	let { position } = ctx;
	for (const [i, e] of gestes.entries()) {
		try {
			({ position } = await executer(page, e, { ...ctx, position, fluide: false }));
		} catch (error) {
			if (!e.facultatif) {
				error.geste = `${chemin}[${i}] (${nomGeste(e)})`;
				throw error;
			}
			log(`  ${chemin} : étape facultative en échec (${premiereLigne(error)}), on continue`);
		}
	}
	return position;
}

/**
 * Contrôle de chaque changement déclaré, en lecture seule : [{ changement, ok, verifie, detail }]. verifie : false
 * quand le contrôle n'a pas pu aller jusqu'au bout (cible introuvable) — l'état reste inconnu.
 */
export async function controlerChangements({ page, scenario, locale, timeout = 10000, log = console.log, jmap = suivreJmap(page), changements }) {
	const s = localiser(scenario, locale);
	const resultats = [];
	for (const [i, c] of (changements ?? s.changements).entries()) {
		try {
			await jouer(page, c.controle, { timeout, jmap, url: s.url, position: { x: SCREEN.width / 2, y: SCREEN.height / 2 } }, { chemin: `changements[${i}].controle`, log });
			resultats.push({ changement: c, ok: true, verifie: true });
		} catch (error) {
			resultats.push({ changement: c, ok: false, verifie: error instanceof VerificationEchouee, detail: `${error.geste ? `${error.geste} : ` : ''}${premiereLigne(error)}`, erreur: error });
		}
	}
	return resultats;
}

/**
 * verifierLangue(moment) : garde-fou de la langue de l'interface (lib/langue.mjs), appelé avant le premier geste, avant
 * chaque capture (et aux mêmes étapes en répétition), au début et à la fin du film ; il lève une erreur si la langue
 * affichée n'est pas celle de la prise. Sans lui (tests sur des pages locales), rien n'est vérifié.
 */
// jmap : session JMAP suivie depuis l'ouverture du navigateur (le tournage la passe, pour que le contrôle de l'état de
// départ puisse lire le compte avant le premier geste) ; sinon suivie à partir d'ici.
export async function runScenario({ page, scenario, locale, mode, recorder, durees = {}, captureDir, signal, timeout = 10000, log = console.log, surEchec, verifierLangue, jmap = suivreJmap(page) }) {
	const s = localiser(scenario, locale);
	const fluide = mode === 'film';
	const reperes = { scenario: s.id, locale, ecran: SCREEN, etapes: [] };
	const ctx = { timeout, jmap, url: s.url };
	const gardes = [s.garde_reponse_automatique && (await garderReponseAutomatique(page)), s.garde_envoi && (await garderEnvoi(page)), s.garde_chat && (await garderMessagesChat(page))].filter(Boolean);
	const garde = gardes.length ? { verifier: () => gardes.forEach((g) => g.verifier()), retirer: () => Promise.all(gardes.map((g) => g.retirer())) } : undefined;
	let position = { x: SCREEN.width / 2, y: SCREEN.height / 2 };
	let premiere;
	// Ce qui n'a pas été remis, dit précisément (code 2 du tournage).
	const restes = [];
	// Un geste des étapes a été joué : le compte a pu changer, les changements sont à défaire.
	let commence = false;
	// Changements trouvés avant la prise (reste d'une prise précédente) : jamais défaits par celle-ci.
	const dejaLa = new Set();
	// Les zones floutées suivent la page pendant tout le scénario : un contenu réel qui apparaît
	// après un geste (page des profils, nouvelle liste) est flouté sans attendre la fin de l'étape.
	let suivre = false;
	let suivi;
	try {
		await verifierLangue?.('avant le premier geste');
		// État de départ : chaque changement que la prise va faire doit être absent du compte.
		for (const r of await controlerChangements({ page, scenario, locale, timeout, log, jmap, changements: s.changements })) {
			if (r.ok) continue;
			if (!r.verifie) throw new Error(`Contrôle de l'état de départ impossible (${r.changement.nom}) : ${r.detail}`);
			dejaLa.add(r.changement);
			restes.push({ quoi: r.changement.nom, detail: `déjà présent avant la prise (reste d'une prise précédente ?), non défait : ${r.detail}`, erreur: r.erreur });
		}
		if (dejaLa.size) throw new Error(`État de départ du compte inattendu : ${[...dejaLa].map((c) => c.nom).join(', ')}. Prise refusée.`);
		for (const e of s.preparation) {
			signal?.throwIfAborted();
			({ position } = await executer(page, e, { ...ctx, fluide: false, position }));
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
			await verifierLangue?.('avant le film');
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
			// Capture (ou, en répétition, l'endroit où elle serait prise) : la langue est vérifiée juste avant l'image.
			const image = mode !== 'film' && e.capture
				? async () => {
						await verifierLangue?.(`avant ${e.capture.fichier}`);
						if (mode === 'captures') await capturer();
					}
				: null;
			// capture.apres : l'image montre le résultat du geste (champ rempli, interrupteur activé).
			if (image && !e.capture.apres) await image();
			commence = true;
			const r = await executer(page, e, { ...ctx, fluide, position });
			recorder?.verifier?.(); // enregistrement planté : inutile de continuer la prise
			garde?.verifier();
			position = r.position;
			await masquer(page, s.masques, timeout);
			if (image && e.capture.apres) {
				await sleep(400);
				await image();
			}
			if (mode === 'film') {
				const minimum = Math.max(e.duree, (durees[e.id] ?? 0) + 0.6);
				const reste = minimum - (secondes() - t0 - debut);
				if (reste > 0) await sleep(reste * 1000);
			} else await sleep(mode === 'captures' ? 400 : 150);
			reperes.etapes.push({ id: e.id, numero, zoom: e.zoom, titre: e.titre, voix: e.voix, debut, fin: secondes() - t0, cible: r.box });
		}
		if (mode === 'film') await verifierLangue?.('à la fin du film');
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
	let remiseFaite = true;
	try {
		position = await jouer(page, s.remise_en_etat, { ...ctx, position }, { chemin: 'remise_en_etat', log });
	} catch (error) {
		remiseFaite = false;
		restes.push({ quoi: error.geste ?? 'remise_en_etat', detail: premiereLigne(error), erreur: error });
	}
	// Changements de la prise : défaits (seulement si la remise en état a abouti : sinon l'écran est dans un état
	// inconnu et l'on ne clique plus), puis contrôlés dans tous les cas.
	const aControler = commence ? s.changements.filter((c) => !dejaLa.has(c)) : [];
	for (const [i, c] of aControler.entries()) {
		if (!remiseFaite || !c.defaire.length) continue;
		try {
			position = await jouer(page, c.defaire, { ...ctx, position }, { chemin: `changements[${i}].defaire`, log });
		} catch (error) {
			log(`  ${c.nom} : défaire en échec (${error.geste ?? ''} ${premiereLigne(error)}), le contrôle dira ce qui reste`);
		}
	}
	for (const r of await controlerChangements({ page, scenario, locale, timeout, log, jmap, changements: aControler })) {
		if (r.ok) log(`  remis : ${r.changement.nom} (contrôlé)`);
		else restes.push({ quoi: r.changement.nom, detail: r.verifie ? `encore présent après la remise en état (${r.detail})` : `contrôle impossible, état inconnu (${r.detail})`, erreur: r.erreur });
	}
	await garde?.retirer();
	if (restes.length) {
		const erreur = new RemiseEnEtatError(restes, premiere);
		// Prise complète (toutes les étapes jouées, film arrêté proprement) : seules la remise en état ou un contrôle
		// ont échoué. Les repères restent montables, une fois le compte vérifié à la main.
		if (!premiere) erreur.reperes = reperes;
		throw erreur;
	}
	if (premiere) throw premiere;
	return reperes;
}
