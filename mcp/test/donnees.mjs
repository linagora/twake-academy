// Données de test : un petit build public (fragments Pagefind, HTML) et un encodeur factice.

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { construireIndex, texteAVectoriser } from '../src/extraction.mjs';
import { Moteur } from '../src/moteur.mjs';

export const SITE = 'https://twake-academy.twake.app';

/** Fragment Pagefind à partir d'un titre et de sections `[niveau, id, titre, texte]`. */
export function fragment(url, titre, sections, { avant = 'Read in English.', sommaire = null } = {}) {
	const mots = avant ? avant.split(' ') : [];
	const anchors = [];
	const ajouter = (texte) => mots.push(...texte.split(/\s+/).filter(Boolean));
	anchors.push({ element: 'h1', id: '_top', text: titre, location: mots.length });
	ajouter(`${titre}.`);
	if (sommaire) ajouter(sommaire);
	for (const [niveau, id, titreSection, texte] of sections) {
		anchors.push({ element: `h${niveau}`, id, text: titreSection, location: mots.length });
		ajouter(`${titreSection}.`);
		ajouter(texte);
	}
	const content = mots.join(' ');
	return { url, content, word_count: mots.length, filters: {}, meta: { title: titre }, anchors };
}

export const encoderFragment = (valeur) => gzipSync(Buffer.from(`pagefind_dcd${JSON.stringify(valeur)}`));

/** HTML d'une page avec le lecteur vidéo de Videos.astro. */
export function htmlVideos(videos, playlist) {
	const spans = videos
		.map(({ titre, youtube }, i) => `<span hidden data-video="${i}"${youtube ? ` data-embed="https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&amp;rel=0"` : ''} data-title="${titre}" data-astro-cid-x></span>`)
		.join('');
	const lien = playlist ? `<a class="kb-videos__playlist" href="https://www.youtube.com/playlist?list=${playlist}" target="_blank">x</a>` : '';
	return `<html><body><kb-video-player class="kb-videos">${spans}${lien}</kb-video-player></body></html>`;
}

/** Build public minimal dans un dossier temporaire : { chemin, fragment, html }[]. */
export function buildPublic(pages) {
	const dist = mkdtempSync(join(tmpdir(), 'mcp-test-'));
	mkdirSync(join(dist, 'pagefind', 'fragment'), { recursive: true });
	pages.forEach(({ chemin, fragment: f, html = '<html></html>', langue = chemin.split('/')[1] }, i) => {
		writeFileSync(join(dist, 'pagefind', 'fragment', `${langue}_${String(i).padStart(7, '0')}.pf_fragment`), encoderFragment(f));
		mkdirSync(join(dist, chemin), { recursive: true });
		writeFileSync(join(dist, chemin, 'index.html'), html);
	});
	return dist;
}

/** Encodeur factice : un vecteur par thème reconnu dans le texte (sens « grossier », déterministe). */
const THEMES = [
	['fichier', 'file', 'partag', 'share', 'lien', 'link'],
	['mail', 'e-mail', 'message', 'absence', 'vacation', 'congé'],
	['agenda', 'calendar', 'réunion', 'meeting'],
];
export function vecteurFactice(texte) {
	const v = new Float32Array(4);
	const bas = texte.toLowerCase();
	THEMES.forEach((mots, i) => {
		if (mots.some((mot) => bas.includes(mot))) v[i] = 1;
	});
	v[3] = 0.1;
	const norme = Math.hypot(...v);
	return v.map((x) => x / norme);
}

/** Petit site : Drive et Mail en français et en anglais, FAQ, une page sans traduction. */
export function petitSite() {
	const page = (chemin, titre, sections, videos = []) => ({ chemin, fragment: fragment(chemin, titre, sections), html: htmlVideos(videos) });
	return buildPublic([
		page('/fr/modules/drive/lien-securise/', 'Partager un fichier par lien sécurisé', [
			[2, 'etapes', 'Étapes', 'Dans Twake Drive, ouvrez Partager puis créez un lien protégé par mot de passe.'],
			[2, 'bon-a-savoir', 'Bon à savoir', 'Envoyez le mot de passe par un autre canal que le lien.'],
		], [{ titre: 'Partager par lien sécurisé', youtube: 'vidFR1' }]),
		page('/en/modules/drive/lien-securise/', 'Share a file via a secure link', [
			[2, 'steps', 'Steps', 'In Twake Drive, open Share and create a password-protected link.'],
		], [{ titre: 'Share via a secure link', youtube: 'vidEN1' }]),
		page('/fr/modules/mail/message-absence/', 'Activer un message d’absence', [
			[2, 'etapes', 'Étapes', 'Dans Twake Mail, ouvrez Paramètres puis Absence pendant vos congés.'],
		], [{ titre: 'Message d’absence', youtube: 'vidFR2' }, { titre: 'Bientôt', youtube: null }]),
		page('/fr/faq/', 'Questions fréquentes', [
			[2, 'fichiers', 'Fichiers', ''],
			[3, 'envoyer', 'Comment envoyer un fichier à une personne extérieure ?', 'Créez un lien de partage dans Twake Drive.'],
			[3, 'corbeille', 'Comment récupérer un fichier supprimé ?', 'Ouvrez la corbeille du Drive et restaurez le fichier.'],
			[3, 'versions', 'Comment revenir à une version précédente d’un fichier ?', 'Le Drive garde l’historique des versions de chaque fichier.'],
		]),
		page('/fr/modules/agenda/reserver-salle/', 'Réserver une salle', [[2, 'etapes', 'Étapes', 'Dans Twake Calendar, choisissez la salle de réunion.']]),
	]);
}

export function petitMoteur(dist) {
	const index = construireIndex(dist, { site: SITE });
	const vecteurs = new Float32Array(index.passages.length * 4);
	index.passages.forEach((passage, i) => vecteurs.set(vecteurFactice(texteAVectoriser(index, passage)), i * 4));
	return new Moteur(index, { vecteurs, dimension: 4, encoder: async (question) => vecteurFactice(question) });
}
