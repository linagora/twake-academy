// Publication d'une vidéo sur la chaîne @twakeai par YouTube Studio (navigateur, sans quota d'API) : la partie pure.
// Ce qu'on attend d'une vidéo, la recherche d'une vidéo déjà téléversée, ce qui manque encore, et la décision de la
// rendre publique. Le pilotage de la page est dans bin/youtube-studio.mjs.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { nomLivrable, outDir } from './config.mjs';
import { metadonneesVideo, playlistDe } from './youtube.mjs';

/** Livrables copiés pour Michel, quand out/ ne les a plus : ~/Downloads/Twake/videos-academy/<module>/. */
export const TELECHARGEMENTS = join(homedir(), 'Downloads', 'Twake', 'videos-academy');

/** Ce que la vidéo doit porter sur YouTube : mêmes titre, description et playlist que la publication par l'API. */
export function attenduDe(scenario, langue) {
	const m = metadonneesVideo(scenario, langue);
	return { titre: m.title, description: m.description, langue, playlist: playlistDe(scenario.id, langue).title, fichier: `${nomLivrable(scenario.id, langue)}.mp4` };
}

/** Chemins de la vidéo, des sous-titres et de la miniature : out/ d'abord, sinon le dossier des téléchargements. */
export function cheminsLivrables(id, langue, existe, { out = outDir(id, langue), telechargements = join(TELECHARGEMENTS, id.split('/')[0]) } = {}) {
	const nom = nomLivrable(id, langue);
	const trouver = (ext) => [join(out, `${nom}.${ext}`), join(telechargements, `${nom}.${ext}`)].find((c) => existe(c)) ?? null;
	return { mp4: trouver('mp4'), vtt: trouver('vtt'), png: trouver('png') };
}

/** Texte comparable d'un champ de YouTube Studio : fins de ligne, espaces insécables et espaces de fin de ligne. */
export const normaliser = (texte) =>
	String(texte ?? '')
		.replace(/\r\n?/g, '\n')
		.replace(/[  ]/g, ' ')
		.split('\n')
		.map((l) => l.trimEnd())
		.join('\n')
		.trim();

/**
 * Vidéo de la chaîne déjà téléversée pour ce livrable : même titre, ou même nom de fichier. YouTube Studio donne à une
 * vidéo qu'il téléverse le nom de son fichier comme titre (sans .mp4), tant que le vrai titre n'est pas posé.
 * `videos` : [{ id, titre, fichier?, televersement }] (televersement : état donné par Studio ou l'API). Un envoi
 * échoué, rejeté ou supprimé ne compte pas. Plusieurs candidates : erreur, on ne choisit pas (--video <id> tranche).
 */
export function videoExistante(videos, { titre, fichier }) {
	const radical = fichier?.replace(/\.[^.]+$/, '');
	const valides = videos.filter((v) => !/failed|rejected|deleted/i.test(v.televersement ?? ''));
	const memeTitre = (t) => [titre, radical].some((x) => x && normaliser(t) === normaliser(x));
	const candidates = valides.filter((v) => (fichier && v.fichier === fichier) || memeTitre(v.titre));
	if (candidates.length > 1) {
		throw new Error(`Plusieurs vidéos de la chaîne correspondent (${candidates.map((v) => `${v.id} « ${v.titre} »`).join(', ')}) : précisez --video <id>`);
	}
	return candidates[0] ?? null;
}

/** Premier sous-titre d'un fichier WebVTT (texte seul), pour reconnaître la piste dans l'éditeur de YouTube Studio. */
export function premierSousTitre(vtt) {
	const blocs = String(vtt).replace(/\r\n?/g, '\n').split(/\n{2,}/);
	for (const bloc of blocs) {
		const lignes = bloc.split('\n');
		const i = lignes.findIndex((l) => l.includes('-->'));
		if (i >= 0) return lignes.slice(i + 1).join('\n').trim();
	}
	return null;
}

/** Objet JSON qui commence à `debut` dans `texte` (accolades équilibrées, chaînes comprises). */
function objetJson(texte, debut) {
	let profondeur = 0;
	let chaine = false;
	for (let i = debut; i < texte.length; i++) {
		const c = texte[i];
		if (chaine) {
			if (c === '\\') i++;
			else if (c === '"') chaine = false;
		} else if (c === '"') chaine = true;
		else if (c === '{') profondeur++;
		else if (c === '}' && --profondeur === 0) return JSON.parse(texte.slice(debut, i + 1));
	}
	throw new Error('réponse du lecteur tronquée');
}

/**
 * Ce que le lecteur de YouTube sait de la vidéo, lu dans la page de lecture (ytInitialPlayerResponse) ouverte avec la
 * session de la chaîne : lisible ou non, durée, chaîne propriétaire, pistes de sous-titres publiées (auto : générées
 * par YouTube). Une piste en brouillon n'y figure pas.
 */
export function lireReponseLecteur(html) {
	const m = /ytInitialPlayerResponse\s*=\s*\{/.exec(html);
	if (!m) return null;
	const r = objetJson(html, m.index + m[0].length - 1);
	return {
		lisible: r.playabilityStatus?.status === 'OK',
		raison: r.playabilityStatus?.reason ?? null,
		duree: Number(r.videoDetails?.lengthSeconds ?? 0),
		chaine: r.videoDetails?.channelId ?? null,
		titre: r.videoDetails?.title ?? null,
		pistes: (r.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []).map((p) => ({ langue: p.languageCode, auto: p.kind === 'asr' })),
	};
}

/**
 * Identifiants YouTube cités dans le frontmatter d'une page du site (`videos: - youtube: <id>`), sans les vidéos à
 * venir (A_COMPLETER). Le corps de la page n'est pas lu : ses exemples de code ne comptent pas.
 */
export function idsYoutube(texte) {
	const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(texte))?.[1] ?? '';
	// « A_COMPLETER » fait lui aussi 11 caractères, comme un identifiant.
	return [...frontmatter.matchAll(/^\s*(?:-\s+)?youtube:\s*["']?([\w-]{11})["']?\s*$/gm)].map((m) => m[1]).filter((id) => id !== 'A_COMPLETER');
}

/**
 * Ce qui manque à la vidéo, d'après l'état relu dans YouTube Studio et le lecteur :
 * { lisible, titre, description, langue, langueMetadonnees, enfants, ia, sousTitres: [langues publiées à la main],
 *   miniature, playlists: [titres] }. `ia` : réponse à « Utilisation de l'IA » (contenu modifié ou synthétique), qui
 * doit être « Oui » : les voix des vidéos sont générées (voix clonée de Michel en français, Gradium en anglais).
 * Liste vide : rien ne manque.
 */
export function manques(etat, attendu) {
	const m = [];
	if (!etat.lisible) m.push('téléversement');
	if (normaliser(etat.titre) !== normaliser(attendu.titre)) m.push('titre');
	if (normaliser(etat.description) !== normaliser(attendu.description)) m.push('description');
	if (etat.langue !== attendu.langue || etat.langueMetadonnees !== attendu.langue) m.push('langue');
	if (etat.enfants !== false) m.push('public visé');
	if (etat.ia !== true) m.push('utilisation de l’IA');
	if (!etat.sousTitres?.includes(attendu.langue)) m.push('sous-titres');
	if (!etat.miniature) m.push('miniature');
	if (!etat.playlists?.includes(attendu.playlist)) m.push('playlist');
	return m;
}

/**
 * Passer la vidéo en Publique ? Seulement quand rien ne manque. Une vidéo déjà publique le reste (on ne la repasse
 * jamais en privée) : `deja` le signale, et `manques` dit ce qu'il faudrait encore compléter.
 */
export function decisionPublier(etat, attendu) {
	const liste = manques(etat, attendu);
	const deja = etat.visibilite === 'publique';
	return { publier: !deja && liste.length === 0, deja, manques: liste };
}
