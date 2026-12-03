// studio/bin/youtube-studio.mjs
// Publication d'une vidéo sur la chaîne @twakeai par YouTube Studio, dans le navigateur de athena
// (lib/youtube-navigateur.mjs) : pas de quota d'API.
//   npm run youtube-studio -- publier <module/action> --langue fr|en [--video <id> | --remplace <id>]
// Sans --video, cherche d'abord une vidéo de la chaîne au même titre ou au nom du fichier (liste des contenus de Studio),
// sinon téléverse le .mp4. --remplace <id> écarte de cette recherche l'ancienne vidéo, au même titre, que le nouveau .mp4
// remplace (YouTube ne permet pas de changer le son d'une vidéo en ligne) : la nouvelle est téléversée, puis complétée.
// Aucun appel à l'API YouTube. Pose titre, description, langue, public visé, « Oui » à « Utilisation de l'IA » (voix
// de synthèse), miniature et playlist du module, publie les sous-titres (.vtt) dans la
// langue de la vidéo, puis la passe en Publique si tous les contrôles sont bons. Relancée, elle complète ce qui manque
// sans rien dupliquer.
//   npm run youtube-studio -- declarer-ia [--video <id>]
// Répond « Oui » à « Utilisation de l'IA » sur chaque vidéo citée dans le frontmatter des pages du site (youtube:),
// ou sur la seule vidéo --video ; ne change rien d'autre. Ignore une vidéo déjà à « Oui » et toute vidéo d'une autre
// chaîne.
//   npm run youtube-studio -- supprimer --video <id> [--essai]
// Supprime définitivement une vidéo de la chaîne remplacée par une autre, seulement si aucune page du dépôt ni la
// vidéothèque du site en ligne ne la cite plus. --essai ouvre la confirmation de YouTube Studio, la décrit et la referme
// sans rien supprimer. Toujours sous le verrou du navigateur :
//   flock -w 3600 ~/.cache/twake-academy-youtube.lock npm run youtube-studio -- publier …
// Codes de sortie : 0 publique et complète (declarer-ia : aucun échec ; supprimer : supprimée) · 2 laissée privée, ou publique incomplète
// (declarer-ia : au moins un échec) · 3 session Google expirée · 4 pas sur la chaîne Twake AI (arrêt avant toute
// écriture suivante) · 1 autre erreur.
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { nomLivrable, OUT_DIR, SITE_DOCS } from '../lib/config.mjs';
import { startXvfb, stopProcess } from '../lib/display.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';
import { CHAINE, ouvrirYoutube, YOUTUBE } from '../lib/youtube-navigateur.mjs';
import { attenduDe, cheminsLivrables, decisionPublier, idsYoutube, lireReponseLecteur, normaliser, premierSousTitre, TELECHARGEMENTS, videoExistante } from '../lib/youtube-studio.mjs';

const STUDIO = 'https://studio.youtube.com';
const CAPTURES = join(OUT_DIR, 'youtube');
// Noms des langues dans l'interface de YouTube Studio (le compte Google est en français).
const NOMS = { fr: 'Français', en: 'Anglais' };

// Sélecteurs de YouTube Studio, relevés le 2026-11-29 (interface en français). Si Studio change, c'est ici.
const S = {
	titre: 'ytcp-video-metadata-editor #title-textarea #textbox',
	description: 'ytcp-video-metadata-editor #description-textarea #textbox',
	enregistrer: 'ytcp-button#save',
	nonEnfants: 'ytkc-made-for-kids-select tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]',
	ouiEnfants: 'ytkc-made-for-kids-select tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_MFK"]',
	// « Utilisation de l'IA » (contenu modifié ou synthétique), dans les paramètres avancés.
	iaOui: 'ytkp-altered-content-select tp-yt-paper-radio-button[name="VIDEO_HAS_ALTERED_CONTENT_YES"]',
	iaNon: 'ytkp-altered-content-select tp-yt-paper-radio-button[name="VIDEO_HAS_ALTERED_CONTENT_NO"]',
	miniatureFichier: 'ytcp-thumbnail-uploader input#file-loader',
	miniatureApercu: 'ytcp-thumbnail-uploader button#preview-button',
	avance: 'ytcp-video-metadata-editor ytcp-button#toggle-button',
	avanceZone: 'ytcp-video-metadata-editor-advanced',
	langueVideo: 'ytcp-video-metadata-editor-advanced ytcp-form-language-input#language-input',
	langueMetadonnees: 'ytcp-video-metadata-editor-advanced ytcp-form-language-input:not(#language-input)',
	playlists: 'ytcp-video-metadata-playlists ytcp-dropdown-trigger',
	playlistsDialogue: 'ytcp-playlist-dialog',
	visibiliteTexte: 'ytcp-video-metadata-visibility #visibility-text',
	visibiliteBouton: 'ytcp-video-metadata-visibility #select-button',
	visibilitePopup: 'ytcp-video-visibility-edit-popup',
	banniere: 'ytcp-banner',
	assistant: 'ytcp-uploads-dialog',
	fichierVideo: 'ytcp-uploads-dialog input[name="Filedata"]',
	lienVideo: 'ytcp-uploads-dialog a[href*="youtu.be/"]',
	erreurEnvoi: 'ytcp-uploads-dialog ytcp-error-section #error-message',
	langueEntete: 'ytgn-video-languages-section #default-language-title',
	editerSousTitres: 'ytgn-video-languages-section #m2-editor-button',
	importerSousTitres: 'ytgn-video-languages-section #upload-default-language-button',
	importDialogue: 'ytve-captions-editor-upload-dialog',
	editeur: 'ytve-captions-editor-modal tp-yt-paper-dialog[aria-modal="true"]',
	comptes: 'ytd-account-item-renderer',
	pageSuivante: 'ytcp-table-footer #navigate-after',
	nomFichier: 'ytcp-video-metadata-editor-sidepanel ytcp-video-info',
	options: 'ytcp-icon-button#overflow-menu-button',
	supprimer: 'tp-yt-paper-item[test-id="VIDEO_DELETE"]',
	// Confirmation de suppression, relevée le 2026-12-03 : case « Je comprends… » puis « Supprimer définitivement ».
	supprimerCase: 'ytcp-checkbox-lit#confirm-checkbox',
	supprimerBouton: 'ytcp-button#confirm-button',
};
// Réponse JSON que la liste des contenus reçoit de Studio, une par page (videoId, title, channelId, status).
const LISTE_VIDEOS = /\/youtubei\/v1\/creator\/list_creator_videos/;

class Arret extends Error {
	constructor(message, code) {
		super(message);
		this.code = code;
	}
}
const sessionExpiree = () => new Arret('Session Google expirée : Michel doit se reconnecter (npm run youtube-navigateur -- connexion, par VNC). Arrêt.', 3);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const compact = (t) => normaliser(t).replace(/\s+/g, ' ');

async function ouvrir(page, url) {
	await page.goto(url, { waitUntil: 'domcontentloaded' });
	await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
	if (new URL(page.url()).host === 'accounts.google.com') throw sessionExpiree();
}

/** Chaîne active dans YouTube Studio (ytcfg), null hors de Studio ou sur une page d'erreur. */
async function chaineActive(page) {
	if (new URL(page.url()).host !== 'studio.youtube.com') return null;
	await page.waitForFunction(() => typeof window.ytcfg?.get === 'function', null, { timeout: 15000 }).catch(() => {});
	return page.evaluate(() => window.ytcfg?.get?.('CHANNEL_ID') ?? null);
}

/** Garde avant chaque écriture : la page est celle de la chaîne Twake AI, sinon tout s'arrête. */
async function garde(page) {
	const active = await chaineActive(page);
	if (active !== CHAINE.id) throw new Arret(`YouTube Studio n'est pas sur la chaîne ${CHAINE.nom} (chaîne active : ${active ?? 'aucune'}, page ${page.url()}). Arrêt sans rien modifier de plus.`, 4);
}

/** Ouvre YouTube Studio sur la chaîne Twake AI ; le compte ouvre par défaut la chaîne personnelle de Michel. */
async function assurerChaine(page) {
	await ouvrir(page, `${STUDIO}/channel/${CHAINE.id}`);
	if (new URL(page.url()).host !== 'studio.youtube.com') throw sessionExpiree();
	if ((await chaineActive(page)) === CHAINE.id) return;
	// « Vous n'êtes pas autorisé » : on change de chaîne par la liste des chaînes du compte (aucune capture ici).
	await ouvrir(page, 'https://www.youtube.com/account');
	const item = page.locator(S.comptes).filter({ hasText: '@twakeai' });
	if ((await item.count()) !== 1) throw new Arret('Chaîne @twakeai introuvable dans la liste des chaînes du compte Google. Arrêt.', 4);
	await item.click();
	await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
	await ouvrir(page, `${STUDIO}/channel/${CHAINE.id}`);
	await garde(page);
	console.log(`Chaîne ${CHAINE.nom} sélectionnée`);
}

/** Ce que le lecteur sait de la vidéo (page de lecture lue avec la session de la chaîne, sans l'afficher). */
async function pageDeLecture(context, videoId) {
	const res = await context.request.get(`https://www.youtube.com/watch?v=${videoId}&hl=fr`);
	const info = lireReponseLecteur(await res.text());
	if (!info) throw new Error(`Page de lecture de ${videoId} sans réponse du lecteur (HTTP ${res.status()})`);
	return info;
}

/** Même chose, avec arrêt si la vidéo est celle d'une autre chaîne. */
async function lecteur(context, videoId) {
	const info = await pageDeLecture(context, videoId);
	if (info.chaine && info.chaine !== CHAINE.id) throw new Arret(`La vidéo ${videoId} appartient à la chaîne ${info.chaine}, pas à ${CHAINE.nom}. Arrêt.`, 4);
	return info;
}
const sousTitresPublies = (info, langue) => info.pistes.some((p) => p.langue === langue && !p.auto);

/**
 * Vidéos de la chaîne, lues dans la liste des contenus de YouTube Studio (brouillons compris), page après page, dans les
 * réponses que la page reçoit : la ligne d'un brouillon n'a pas de lien vers sa vidéo.
 */
async function videosDeLaChaine(page) {
	const lots = [];
	const ecoute = (res) => {
		if (LISTE_VIDEOS.test(res.url())) lots.push(res.json().catch(() => null));
	};
	page.on('response', ecoute);
	try {
		await ouvrir(page, `${STUDIO}/channel/${CHAINE.id}/videos/upload`);
		await garde(page);
		for (let i = 0; i < 100; i++) {
			await page.locator('ytcp-video-row').first().waitFor({ timeout: 30000 }).catch(() => {});
			const suivante = page.locator(S.pageSuivante);
			if (!(await suivante.count()) || (await suivante.getAttribute('aria-disabled')) === 'true') break;
			await suivante.click();
			await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
			await page.waitForTimeout(1500);
		}
	} finally {
		page.off('response', ecoute);
	}
	const reponses = (await Promise.all(lots)).filter(Boolean);
	const parId = new Map();
	for (const v of reponses.flatMap((r) => r.videos ?? [])) parId.set(v.videoId, { id: v.videoId, titre: v.title ?? '', chaine: v.channelId, televersement: v.status ?? '' });
	const total = Math.max(0, ...reponses.map((r) => Number(r.videosTotalSize?.size ?? 0)));
	// Liste incomplète : on ne peut pas affirmer que la vidéo n'est pas déjà là, donc pas de téléversement.
	if (!reponses.length || parId.size < total) throw new Error(`Liste des vidéos de la chaîne incomplète (${parId.size} lues sur ${total || '?'}) : précisez --video <id>`);
	return [...parId.values()].filter((v) => v.chaine === CHAINE.id);
}

/** Téléverse le .mp4 ; attend que la vidéo soit lisible (envoi terminé), puis la laisse en brouillon privé. */
async function televerser(page, context, mp4) {
	await ouvrir(page, `${STUDIO}/channel/${CHAINE.id}/videos/upload?d=ud`);
	await garde(page);
	await page.locator(S.fichierVideo).setInputFiles(mp4);
	const lien = await page.waitForFunction(
		(s) => [...document.querySelectorAll(s)].map((a) => /youtu\.be\/([\w-]{11})/.exec(a.href)?.[1]).find(Boolean),
		S.lienVideo,
		{ timeout: 180000 },
	);
	const videoId = await lien.jsonValue();
	console.log(`Téléversement en cours : ${videoId}`);
	for (const debut = Date.now(); ; await sleep(15000)) {
		// Seul un message affiché compte : l'assistant garde un « Petit problème… » masqué même quand l'envoi réussit.
		const erreur = await page.locator(S.erreurEnvoi).filter({ visible: true }).first().innerText({ timeout: 1000 }).catch(() => '');
		if (erreur.trim()) throw new Error(`Téléversement refusé par YouTube : ${erreur.trim()}`);
		// Pendant l'envoi, la page de lecture n'a parfois pas encore de réponse du lecteur : on attend.
		const info = await lecteur(context, videoId).catch((e) => {
			if (e instanceof Arret) throw e;
			return null;
		});
		if (info?.lisible) break;
		if (Date.now() - debut > 45 * 60_000) throw new Error(`Vidéo ${videoId} toujours pas lisible après 45 minutes`);
	}
	console.log('Téléversement : terminé');
	// L'envoi est fini : quitter l'assistant laisse la vidéo en brouillon privé, complétée ensuite comme les autres.
	page.once('dialog', (d) => d.accept().catch(() => {}));
	return videoId;
}

async function ouvrirDetails(page, videoId) {
	await ouvrir(page, `${STUDIO}/video/${videoId}/edit`);
	await garde(page);
	await page.locator(S.titre).waitFor({ state: 'visible', timeout: 60000 });
	await page.waitForTimeout(1500);
	if ((await page.locator(S.avanceZone).count()) === 0 || !(await page.locator(S.avanceZone).isVisible())) {
		await page.locator(S.avance).click();
		await page.locator(S.langueVideo).waitFor({ state: 'visible', timeout: 15000 });
		// Les paramètres avancés finissent de s'initialiser après leur affichage : un choix fait trop tôt est effacé
		// (« Utilisation de l'IA », vu le 2026-11-29), et « Enregistrer » redevient inactif sans rien envoyer.
		await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
		await page.waitForTimeout(2500);
	}
}

/** Langue d'un sélecteur (code de YouTube : fr, en), telle qu'avant ; avec `voulue`, la choisit si besoin. */
async function langue(page, selecteur, voulue = null) {
	const champ = page.locator(selecteur);
	await champ.scrollIntoViewIfNeeded();
	await champ.locator('ytcp-dropdown-trigger').click();
	const choisie = page.locator('tp-yt-paper-item[aria-selected="true"]:visible').first();
	await page.locator('tp-yt-paper-item[test-id]:visible').first().waitFor({ timeout: 15000 });
	const actuelle = (await choisie.count()) ? await choisie.getAttribute('test-id') : null;
	if (voulue && actuelle !== voulue) {
		await garde(page);
		await page.locator(`tp-yt-paper-item[test-id="${voulue}"]:visible`).click();
		await page.waitForTimeout(400);
		return actuelle;
	}
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	return actuelle;
}

/** Playlists cochées ; avec `voulue`, la coche si elle n'y est pas. `existe` : la playlist voulue est sur la chaîne. */
async function playlists(page, voulue = null) {
	await page.locator(S.playlists).scrollIntoViewIfNeeded();
	await page.locator(S.playlists).click();
	const d = page.locator(S.playlistsDialogue);
	await d.locator('ytcp-ve').first().waitFor({ state: 'visible', timeout: 15000 });
	const lignes = await d.evaluate((el) =>
		[...el.querySelectorAll('ytcp-ve')].map((v) => ({ titre: v.querySelector('.label-text')?.innerText.trim(), cochee: v.querySelector('#checkbox')?.getAttribute('aria-checked') === 'true' })).filter((l) => l.titre),
	);
	const cochees = lignes.filter((l) => l.cochee).map((l) => l.titre);
	const existe = voulue ? lignes.some((l) => l.titre === voulue) : true;
	let cochee = false;
	if (voulue && existe && !cochees.includes(voulue)) {
		await garde(page);
		const ligne = d.locator('ytcp-ve').filter({ has: page.getByText(voulue, { exact: true }) });
		// Le clic sur la case elle-même est intercepté par son conteneur : on clique le composant entier.
		await ligne.locator('ytcp-checkbox-lit').click();
		await ligne.locator('#checkbox[aria-checked="true"]').waitFor({ timeout: 10000 });
		cochee = true;
	}
	await d.locator('.done-button').click();
	await d.locator('ytcp-ve').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
	return { cochees: cochee ? [...cochees, voulue] : cochees, existe, cochee };
}

/** État de la page Détails (après ouvrirDetails). */
async function lireDetails(page) {
	const etat = await page.evaluate((S) => {
		const q = (s) => document.querySelector(s);
		const apercu = q(S.miniatureApercu);
		const coche = (s) => q(s)?.getAttribute('aria-checked') === 'true';
		const banniere = [...document.querySelectorAll(S.banniere)].map((b) => b.innerText).join(' ');
		return {
			titre: q(S.titre)?.innerText ?? '',
			description: q(S.description)?.innerText ?? '',
			enfants: coche(S.nonEnfants) ? false : coche(S.ouiEnfants) ? true : null,
			ia: coche(S.iaOui) ? true : coche(S.iaNon) ? false : null,
			miniature: !!apercu && apercu.getBoundingClientRect().width > 0,
			brouillon: /brouillon|draft/i.test(banniere),
			visibiliteTexte: q(S.visibiliteTexte)?.innerText.trim() ?? null,
		};
	}, S);
	const visibilites = { Publique: 'publique', Public: 'publique', Privée: 'privee', Private: 'privee', 'Non répertoriée': 'non-repertoriee', Unlisted: 'non-repertoriee' };
	etat.visibilite = etat.brouillon ? 'brouillon' : (visibilites[etat.visibiliteTexte] ?? etat.visibiliteTexte);
	return etat;
}

async function remplir(page, selecteur, texte, nom) {
	await garde(page);
	const champ = page.locator(selecteur);
	await champ.fill(texte);
	await page.waitForTimeout(500);
	if (normaliser(await champ.innerText()) !== normaliser(texte)) throw new Error(`${nom} : le texte relu dans YouTube Studio diffère du texte voulu (rien n'est enregistré)`);
}

/** « Oui » à « Utilisation de l'IA » (page Détails ouverte, paramètres avancés dépliés). */
async function repondreOuiIa(page) {
	await garde(page);
	const oui = page.locator(S.iaOui);
	await oui.scrollIntoViewIfNeeded();
	await oui.click();
	await page.locator(`${S.iaOui}[aria-checked="true"]`).waitFor({ timeout: 10000 });
	// « Enregistrer » ne s'active qu'un instant après le clic : sans cette attente, rien ne partirait.
	await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('aria-disabled') === 'false', S.enregistrer, { timeout: 15000 });
	await page.waitForTimeout(1000);
	const tenu = await page.evaluate((S) => document.querySelector(S.iaOui)?.getAttribute('aria-checked') === 'true' && document.querySelector(S.enregistrer)?.getAttribute('aria-disabled') === 'false', S);
	if (!tenu) throw new Error('« Oui » effacé par la page avant l’enregistrement');
}

async function enregistrer(page) {
	const bouton = page.locator(S.enregistrer);
	if ((await bouton.getAttribute('aria-disabled')) === 'true') return false;
	await garde(page);
	await bouton.click();
	await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('aria-disabled') === 'true', S.enregistrer, { timeout: 180000 });
	await page.waitForTimeout(1500);
	return true;
}

/** Titre, description, public visé, miniature, langues et playlist, en un seul enregistrement. */
async function completerDetails(page, videoId, attendu, fichiers) {
	await ouvrirDetails(page, videoId);
	const d = await lireDetails(page);
	const info = await page.locator(S.nomFichier).innerText().catch(() => '');
	const fichier = /(?:Nom du fichier|Filename)\s*\n\s*(\S+)/.exec(info)?.[1];
	if (fichier && fichier !== attendu.fichier) console.log(`Attention : le fichier de cette vidéo est ${fichier}, pas ${attendu.fichier}`);
	const faits = [];
	if (normaliser(d.titre) !== normaliser(attendu.titre)) {
		await remplir(page, S.titre, attendu.titre, 'Titre');
		faits.push('titre');
	}
	if (normaliser(d.description) !== normaliser(attendu.description)) {
		await remplir(page, S.description, attendu.description, 'Description');
		faits.push('description');
	}
	if (d.enfants !== false) {
		await garde(page);
		await page.locator(S.nonEnfants).click();
		faits.push('public visé');
	}
	if (d.ia !== true) {
		await repondreOuiIa(page);
		faits.push('utilisation de l’IA : Oui');
	}
	if (!d.miniature) {
		await garde(page);
		await page.locator(S.miniatureFichier).setInputFiles(fichiers.png);
		await page.waitForFunction((s) => (document.querySelector(s)?.getBoundingClientRect().width ?? 0) > 0, S.miniatureApercu, { timeout: 60000 });
		faits.push('miniature');
	}
	if ((await langue(page, S.langueVideo, attendu.langue)) !== attendu.langue) faits.push('langue de la vidéo');
	if ((await langue(page, S.langueMetadonnees, attendu.langue)) !== attendu.langue) faits.push('langue du titre et de la description');
	const p = await playlists(page, attendu.playlist);
	if (!p.existe) console.log(`Playlist « ${attendu.playlist} » absente de la chaîne : à créer dans YouTube Studio (la commande ne la crée pas)`);
	if (p.cochee) faits.push(`playlist « ${attendu.playlist} »`);
	if (faits.length) {
		await enregistrer(page);
		console.log(`Détails enregistrés : ${faits.join(', ')}`);
	} else console.log('Détails : déjà à jour');
}

/** Publie le brouillon de sous-titres ouvert dans l'éditeur s'il vient de ce fichier ; sinon referme l'éditeur. */
async function publierBrouillonSousTitres(page, langueVideo, premier) {
	await garde(page);
	await page.locator(S.editerSousTitres).click();
	const editeur = page.locator(S.editeur);
	if (!(await editeur.waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false))) {
		// Pas d'éditeur (aucune piste ?) : on referme ce qui s'est ouvert, l'import suit.
		await page.keyboard.press('Escape');
		return false;
	}
	await page.waitForTimeout(2500);
	const { entete, texte } = await editeur.evaluate((d) => ({ entete: d.innerText.split('\n')[0].trim(), texte: d.querySelector('textarea')?.value ?? null }));
	if (entete === NOMS[langueVideo] && texte !== null && compact(texte) === compact(premier)) {
		await garde(page);
		await editeur.locator('#publish-button').click();
		await editeur.waitFor({ state: 'hidden', timeout: 60000 });
		return true;
	}
	const fermer = editeur.locator('#close-button');
	if (await fermer.isVisible().catch(() => false)) await fermer.click();
	else await page.keyboard.press('Escape');
	await editeur.waitFor({ state: 'hidden', timeout: 15000 });
	return false;
}

/** Sous-titres dans la langue de la vidéo : import du .vtt (avec synchronisation) puis publication de la piste. */
async function poserSousTitres(page, context, videoId, langueVideo, vtt) {
	await ouvrir(page, `${STUDIO}/video/${videoId}/translations`);
	await garde(page);
	const entete = await page.locator(S.langueEntete).innerText({ timeout: 30000 });
	if (!entete.includes(NOMS[langueVideo])) throw new Error(`Page Langues : « ${entete.trim()} », alors que la vidéo doit être en ${NOMS[langueVideo]}`);
	const premier = premierSousTitre(await readFile(vtt, 'utf8'));
	if (!premier) throw new Error(`${vtt} : aucun sous-titre`);
	// Une piste déjà importée mais restée en brouillon (essai interrompu) est publiée sans être importée de nouveau.
	if (!(await publierBrouillonSousTitres(page, langueVideo, premier))) {
		await garde(page);
		await page.locator(S.importerSousTitres).click();
		const dialogue = page.locator(S.importDialogue);
		const avecTemps = dialogue.locator('tp-yt-paper-radio-button').first();
		await avecTemps.waitFor({ state: 'visible', timeout: 15000 });
		if (!/synchronisation|timing/i.test(await avecTemps.innerText())) throw new Error(`Import des sous-titres : choix inattendu « ${await avecTemps.innerText()} »`);
		await avecTemps.click();
		// « Continuer » n'a plus d'identifiant (#confirm-button jusqu'à fin novembre 2026) : repéré par son libellé.
		const continuer = dialogue.locator('ytcp-button').filter({ hasText: /^\s*Continuer\s*$/ });
		const [selecteur] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), continuer.click()]);
		await selecteur.setFiles(vtt);
		await page.waitForTimeout(5000);
		if (!(await publierBrouillonSousTitres(page, langueVideo, premier))) throw new Error('Sous-titres importés, mais introuvables dans l’éditeur de YouTube Studio');
	}
	for (let i = 0; i < 12; i++) {
		if (sousTitresPublies(await lecteur(context, videoId), langueVideo)) return console.log(`Sous-titres : publiés (${NOMS[langueVideo]})`);
		await sleep(5000);
	}
	throw new Error('Sous-titres publiés dans Studio, mais absents du lecteur après une minute');
}

/** État complet, relu après les modifications, pour la décision de publier. */
async function lireEtat(page, context, videoId) {
	await ouvrirDetails(page, videoId);
	const d = await lireDetails(page);
	const langueVideo = await langue(page, S.langueVideo);
	const langueMetadonnees = await langue(page, S.langueMetadonnees);
	const { cochees } = await playlists(page);
	const l = await lecteur(context, videoId);
	return { ...d, langue: langueVideo, langueMetadonnees, playlists: cochees, lisible: l.lisible, sousTitres: l.pistes.filter((p) => !p.auto).map((p) => p.langue) };
}

/** Passe la vidéo en Publique : par l'assistant pour un brouillon, par le menu Visibilité sinon. */
async function rendrePublique(page, videoId, brouillon) {
	await garde(page);
	if (brouillon) {
		await page.locator(`${S.banniere} ytcp-button`).filter({ hasText: /brouillon|draft/i }).first().click();
		const assistant = page.locator(S.assistant);
		await assistant.locator('#step-badge-3').click();
		await assistant.locator('tp-yt-paper-radio-button[name="PUBLIC"]').click();
		await garde(page);
		await assistant.locator('#done-button').click();
	} else {
		await page.locator(S.visibiliteBouton).click();
		const popup = page.locator(S.visibilitePopup);
		await popup.locator('tp-yt-paper-radio-button[name="PUBLIC"]').click();
		await popup.locator('#save-button').click();
		await enregistrer(page);
	}
	// L'assistant reste ouvert derrière la fenêtre « Vidéo mise en ligne » : la publication se constate de l'extérieur
	// (oEmbed ne répond que pour une vidéo publique ou non répertoriée), puis la page rouverte ferme ces fenêtres.
	if (!(await oembed(videoId))) throw new Error(`Vidéo ${videoId} : publication demandée, mais oEmbed ne répond pas 200 après deux minutes`);
	await ouvrirDetails(page, videoId);
}

async function oembed(videoId) {
	for (let i = 0; i < 24; i++) {
		const res = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
		if (res.ok) return true;
		await sleep(5000);
	}
	return false;
}

async function publier(id, langueVideo, videoId, remplacee) {
	const scenario = localiser(await loadScenario(id), langueVideo);
	const attendu = attenduDe(scenario, langueVideo);
	const fichiers = cheminsLivrables(id, langueVideo, existsSync);
	const nom = nomLivrable(id, langueVideo);
	if (!fichiers.vtt || !fichiers.png) throw new Error(`${nom}.vtt ou ${nom}.png introuvable (out/${id}/${langueVideo}/ ou ${join(TELECHARGEMENTS, id.split('/')[0])}/)`);
	if (!videoId && !fichiers.mp4) console.log(`${nom}.mp4 introuvable : seule une vidéo déjà sur la chaîne pourra être complétée`);
	await mkdir(CAPTURES, { recursive: true });
	const xvfb = await startXvfb({ display: YOUTUBE.display }).catch((error) => {
		if (/déjà utilisé/.test(error.message)) throw new Error(`L'écran ${YOUTUBE.display} du navigateur YouTube est déjà utilisé : une commande à la fois, sous flock -w 3600 ${YOUTUBE.verrou}`);
		throw error;
	});
	const { context, page } = await ouvrirYoutube();
	try {
		await assurerChaine(page);
		if (!videoId) {
			const videos = await videosDeLaChaine(page);
			if (remplacee && !videos.some((v) => v.id === remplacee)) throw new Error(`--remplace ${remplacee} : vidéo absente de la chaîne ${CHAINE.nom}`);
			const existante = videoExistante(videos.filter((v) => v.id !== remplacee), attendu);
			console.log(`Vidéos de la chaîne lues dans Studio : ${videos.length}`);
			if (existante) {
				videoId = existante.id;
				console.log(`Vidéo déjà sur la chaîne : ${videoId} (« ${existante.titre} »)`);
			} else if (!fichiers.mp4) throw new Error(`Aucune vidéo de la chaîne ne correspond, et ${nom}.mp4 est introuvable`);
			else videoId = await televerser(page, context, fichiers.mp4);
		}
		await lecteur(context, videoId); // vérifie que la vidéo est bien sur la chaîne Twake AI
		await completerDetails(page, videoId, attendu, fichiers);
		if (!sousTitresPublies(await lecteur(context, videoId), langueVideo)) await poserSousTitres(page, context, videoId, langueVideo, fichiers.vtt);
		else console.log('Sous-titres : déjà publiés');
		let etat = await lireEtat(page, context, videoId);
		const decision = decisionPublier(etat, attendu);
		if (decision.publier) {
			await rendrePublique(page, videoId, etat.brouillon);
			etat = await lireEtat(page, context, videoId);
		}
		const publique = etat.visibilite === 'publique';
		const restants = decisionPublier(etat, attendu).manques;
		await rm(join(CAPTURES, `${videoId}-erreur.png`), { force: true });
		if (publique && !restants.length) {
			if (!(await oembed(videoId))) throw new Error(`Vidéo ${videoId} publique dans Studio, mais oEmbed ne répond pas 200 après deux minutes`);
			console.log(decision.deja ? 'Visibilité : déjà publique' : 'Visibilité : publique');
			console.log(`youtube: ${videoId}`);
			return 0;
		}
		if (publique) console.log(`Vidéo ${videoId} publique, mais il manque encore : ${restants.join(', ')}`);
		else console.log(`Vidéo ${videoId} laissée ${etat.visibilite === 'brouillon' ? 'en brouillon privé' : etat.visibilite} : ${restants.length ? `il manque ${restants.join(', ')}` : 'tout est posé, mais la publication n’a pas abouti'}`);
		return 2;
	} catch (error) {
		// Capture d'erreur seulement sur la chaîne Twake AI (jamais de la chaîne personnelle), dans out/youtube/.
		if ((await chaineActive(page).catch(() => null)) === CHAINE.id) {
			const capture = join(CAPTURES, `${videoId ?? 'televersement'}-erreur.png`);
			await page.screenshot({ path: capture }).catch(() => {});
			console.error(`Capture : ${capture} (à supprimer une fois lue)`);
		}
		throw error;
	} finally {
		await context.close().catch(() => {});
		await stopProcess(xvfb);
	}
}

/** Vidéos citées dans le frontmatter des pages du site (FR et EN), avec les pages qui les citent. */
async function videosDesPages() {
	const pages = new Map();
	for (const f of (await readdir(SITE_DOCS, { recursive: true })).filter((f) => f.endsWith('.mdx')).sort()) {
		for (const id of idsYoutube(await readFile(join(SITE_DOCS, f), 'utf8'))) pages.set(id, [...(pages.get(id) ?? []), f]);
	}
	return pages;
}

/** Pages de la vidéothèque du site en ligne qui citent encore la vidéo (la version publiée peut retarder sur le dépôt). */
async function citeeEnLigne(videoId) {
	const pages = [];
	for (const langue of ['fr', 'en']) {
		const url = `https://twake-academy.twake.app/${langue}/videos/`;
		const res = await fetch(url);
		if (!res.ok) throw new Error(`${url} : HTTP ${res.status}, impossible de vérifier que le site ne cite plus ${videoId}`);
		if ((await res.text()).includes(videoId)) pages.push(url);
	}
	return pages;
}

/** Supprime définitivement une vidéo de la chaîne que le site ne cite plus ; --essai s'arrête à la confirmation. */
async function supprimer(videoId, essai) {
	const pages = (await videosDesPages()).get(videoId);
	if (pages) throw new Error(`${videoId} est encore citée par ${pages.join(', ')} : retirez-la du site avant de la supprimer`);
	const enLigne = await citeeEnLigne(videoId);
	if (enLigne.length) throw new Error(`${videoId} est encore citée par le site en ligne (${enLigne.join(', ')}) : publiez d'abord le site`);
	const xvfb = await startXvfb({ display: YOUTUBE.display });
	const { context, page } = await ouvrirYoutube();
	try {
		await assurerChaine(page);
		const info = await lecteur(context, videoId); // arrêt (code 4) si la vidéo est d'une autre chaîne
		if (!info.chaine) throw new Error(`Chaîne de ${videoId} illisible sur sa page de lecture (${info.raison ?? 'sans raison'}) : rien n'est supprimé`);
		await ouvrir(page, `${STUDIO}/video/${videoId}/edit`);
		await garde(page);
		await page.locator(S.titre).waitFor({ state: 'visible', timeout: 60000 });
		const titre = await page.locator(S.titre).innerText();
		await page.locator(S.options).click();
		await page.locator(S.supprimer).click();
		const dialogue = page.locator('tp-yt-paper-dialog, ytcp-dialog').filter({ visible: true }).last();
		await dialogue.waitFor({ timeout: 15000 });
		if (essai) {
			console.log(`Confirmation de suppression de ${videoId} (« ${titre} ») :\n${(await dialogue.innerText()).trim()}`);
			console.log(await dialogue.evaluate((d) => [...d.querySelectorAll('ytcp-checkbox-lit, tp-yt-paper-checkbox, ytcp-button, button')]
				.filter((e) => e.offsetParent).map((e) => `${e.tagName.toLowerCase()}#${e.id} « ${e.innerText.trim()} »`).join('\n')));
			await page.keyboard.press('Escape');
			console.log('Essai : rien n’a été supprimé');
			return 0;
		}
		const texte = await dialogue.innerText();
		if (!/Supprimer définitivement/.test(texte) || !texte.includes(titre.trim())) throw new Error(`Confirmation inattendue, rien n'est supprimé :\n${texte.trim()}`);
		await dialogue.locator(S.supprimerCase).click();
		if ((await dialogue.locator(`${S.supprimerCase} #checkbox`).getAttribute('aria-checked').catch(() => null)) === 'false') throw new Error('Case de confirmation restée décochée : rien n’est supprimé');
		await garde(page);
		await dialogue.locator(S.supprimerBouton).filter({ hasText: 'Supprimer définitivement' }).click();
		// La page de lecture d'une vidéo supprimée ne répond plus à oEmbed.
		for (let i = 0; i < 24; i++) {
			const res = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
			if (!res.ok) {
				console.log(`Supprimée : ${videoId} (« ${titre.trim()} ») — oEmbed ${res.status}`);
				return 0;
			}
			await sleep(5000);
		}
		throw new Error(`${videoId} répond encore à oEmbed deux minutes après la suppression : à vérifier dans YouTube Studio`);
	} finally {
		await context.close().catch(() => {});
		await stopProcess(xvfb);
	}
}

/** « Oui » à « Utilisation de l'IA » sur chaque vidéo, sans rien changer d'autre. */
async function declarerIa(ids) {
	const bilan = { oui: 0, deja: 0, echec: 0, horsChaine: 0 };
	await mkdir(CAPTURES, { recursive: true });
	const xvfb = await startXvfb({ display: YOUTUBE.display }).catch((error) => {
		if (/déjà utilisé/.test(error.message)) throw new Error(`L'écran ${YOUTUBE.display} du navigateur YouTube est déjà utilisé : une commande à la fois, sous flock -w 3600 ${YOUTUBE.verrou}`);
		throw error;
	});
	const { context, page } = await ouvrirYoutube();
	try {
		await assurerChaine(page);
		for (const [i, id] of ids.entries()) {
			const rang = `[${i + 1}/${ids.length}] ${id}`;
			try {
				// Seulement les vidéos de la chaîne Twake AI, reconnue positivement dans la page de lecture.
				const info = await pageDeLecture(context, id);
				if (info.chaine !== CHAINE.id) {
					bilan.horsChaine++;
					console.log(`${rang} : ignorée, ${info.chaine ? `vidéo de la chaîne ${info.chaine}` : `chaîne inconnue (${info.raison ?? 'vidéo indisponible'})`}`);
					continue;
				}
				await ouvrirDetails(page, id);
				const avant = await lireDetails(page);
				if (avant.ia === true) {
					bilan.deja++;
					console.log(`${rang} « ${avant.titre} » : déjà « Oui »`);
					continue;
				}
				// Rien d'autre ne doit partir avec l'enregistrement.
				if ((await page.locator(S.enregistrer).getAttribute('aria-disabled')) !== 'true') throw new Error('modifications en attente avant la réponse : rien n’est enregistré');
				await repondreOuiIa(page);
				// L'enregistrement doit partir pour de bon : réponse de Studio à la mise à jour des métadonnées.
				const miseAJour = page.waitForResponse((r) => /\/youtubei\/v1\/video_manager\/metadata_update/.test(r.url()), { timeout: 60000 });
				if (!(await enregistrer(page))) throw new Error('« Enregistrer » resté inactif après la réponse');
				const reponse = await miseAJour.catch(() => null);
				if (!reponse?.ok()) throw new Error(`enregistrement non envoyé ou refusé (${reponse ? `HTTP ${reponse.status()}` : 'aucune requête metadata_update'})`);
				await ouvrirDetails(page, id);
				const apres = await lireDetails(page);
				if (apres.ia !== true) throw new Error('« Oui » enregistré, mais pas relu');
				if (normaliser(apres.titre) !== normaliser(avant.titre) || normaliser(apres.description) !== normaliser(avant.description) || apres.visibilite !== avant.visibilite) {
					throw new Error('titre, description ou visibilité différents après l’enregistrement : à vérifier à la main');
				}
				bilan.oui++;
				console.log(`${rang} « ${apres.titre} » : passée à « Oui »${avant.ia === false ? ' (était « Non »)' : ''}`);
			} catch (error) {
				if (error instanceof Arret) throw error;
				bilan.echec++;
				console.log(`${rang} : échec (${error.message.split('\n')[0]})`);
				if ((await chaineActive(page).catch(() => null)) === CHAINE.id) await page.screenshot({ path: join(CAPTURES, `${id}-erreur.png`) }).catch(() => {});
			}
		}
	} finally {
		await context.close().catch(() => {});
		await stopProcess(xvfb);
	}
	console.log(`Total : ${ids.length} vidéo(s) · ${bilan.oui} passée(s) à « Oui » · ${bilan.deja} déjà à « Oui » · ${bilan.echec} en échec · ${bilan.horsChaine} hors de la chaîne ${CHAINE.nom}`);
	if (bilan.echec) console.log(`Captures des échecs : ${CAPTURES}/<id>-erreur.png (à supprimer une fois lues)`);
	return bilan.echec ? 2 : 0;
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string' }, video: { type: 'string' }, remplace: { type: 'string' }, essai: { type: 'boolean' } } });
try {
	for (const option of ['video', 'remplace']) {
		if (values[option] && !/^[\w-]{11}$/.test(values[option])) throw new Error(`--${option} ${values[option]} : identifiant YouTube attendu (11 caractères)`);
	}
	if (values.video && values.remplace) throw new Error('--video et --remplace s’excluent : --video complète une vidéo, --remplace en téléverse une nouvelle');
	if (positionals[0] === 'supprimer') {
		if (!values.video) throw new Error('supprimer --video <id> : identifiant de la vidéo à supprimer attendu');
		process.exit(await supprimer(values.video, values.essai));
	}
	if (positionals[0] === 'declarer-ia') {
		const pages = await videosDesPages();
		if (values.video && !pages.has(values.video)) console.log(`${values.video} n'est cité par aucune page du site`);
		const ids = values.video ? [values.video] : [...pages.keys()];
		console.log(`${ids.length} vidéo(s) à vérifier`);
		process.exit(await declarerIa(ids));
	}
	if (positionals[0] !== 'publier' || !positionals[1] || !['fr', 'en'].includes(values.langue)) {
		console.error('Commandes : publier <module/action> --langue fr|en [--video <id> | --remplace <id>] · declarer-ia [--video <id>] · supprimer --video <id> [--essai]');
		process.exit(1);
	}
	process.exit(await publier(positionals[1], values.langue, values.video, values.remplace));
} catch (error) {
	console.error(error.message);
	process.exit(error.code ?? 1);
}
