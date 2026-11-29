// Construction de l'index à partir du build public (dist/public) : fragments Pagefind pour le texte,
// HTML des pages pour les vidéos. Rien d'autre n'est lu : le build public est déjà filtré et vérifié
// par check:leaks, aucun contenu interne ne peut donc entrer dans l'index.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

export const VERSION_INDEX = 1;
const PREFIXE_FRAGMENT = 'pagefind_dcd';
const LANGUES = ['fr', 'en'];
/** Au-delà, une section est découpée en passages qui se chevauchent (le modèle lit 512 jetons au plus). */
export const MOTS_MAX_PASSAGE = 220;
const MOTS_FENETRE = 180;
const MOTS_CHEVAUCHEMENT = 40;

/** Libellés de l'interface mêlés au texte par Pagefind (sommaire, bloc des vidéos). */
const LIBELLES = {
	fr: { sommaire: 'Sur cette page', videos: 'Démos vidéo', playlist: 'Ouvrir la playlist sur YouTube.' },
	en: { sommaire: 'On this page', videos: 'Video demos', playlist: 'Open the playlist on YouTube.' },
};

/** Fragment Pagefind (gzip, préfixe `pagefind_dcd`, puis JSON). */
export function lireFragment(buffer) {
	const texte = gunzipSync(buffer).toString('utf8');
	if (!texte.startsWith(PREFIXE_FRAGMENT)) throw new Error('Fragment Pagefind sans préfixe pagefind_dcd');
	return JSON.parse(texte.slice(PREFIXE_FRAGMENT.length));
}

/** Langue et module d'un chemin (`/fr/modules/drive/lien-securise/` → fr, drive). */
export function analyserChemin(chemin) {
	const [langue, rubrique, module] = chemin.split('/').filter(Boolean);
	return { langue: LANGUES.includes(langue) ? langue : null, module: rubrique === 'modules' && module ? module : null };
}

const sansPoint = (mot) => mot.replace(/\.$/, '');
const motsDe = (texte) => texte.split(/\s+/).filter(Boolean);

/** Vrai si `attendus` (mots) commence à la position `i` de `mots`, ponctuation finale ignorée. */
function correspond(mots, i, attendus) {
	if (attendus.length === 0 || i + attendus.length > mots.length) return false;
	return attendus.every((mot, k) => sansPoint(mots[i + k]) === sansPoint(mot));
}

/** Retire en tête de `mots` les suites listées (dans l'ordre, chacune au plus une fois). */
function retirerEnTete(mots, suites) {
	let i = 0;
	let k = 0;
	while (k < suites.length) {
		const j = suites.findIndex((suite, n) => n >= k && correspond(mots, i, suite));
		if (j === -1) break;
		i += suites[j].length;
		k = j + 1;
	}
	return mots.slice(i);
}

/** Retire le sommaire (« Sur cette page » suivi des titres de la page) de l'introduction. */
function retirerSommaire(mots, langue, titres) {
	const debut = motsDe(LIBELLES[langue].sommaire);
	const i = mots.findIndex((_, n) => correspond(mots, n, debut));
	if (i === -1) return mots;
	const reste = retirerEnTete(mots.slice(i + debut.length), titres.map(motsDe));
	return [...mots.slice(0, i), ...reste];
}

/**
 * Sections d'une page à partir d'un fragment : une par titre (h1 = introduction), texte nettoyé.
 * Le bloc « Démos vidéo » n'est pas une section : son titre, les titres des vidéos et le lien de la
 * playlist sont retirés, et le texte qui le suit rejoint la section précédente.
 */
export function sections(fragment, langue, titresVideos = []) {
	const mots = fragment.content.split(/\s+/);
	const ancres = fragment.anchors.filter((ancre) => ancre.location < mots.length);
	const titres = ancres.filter((ancre) => ancre.element !== 'h1').map((ancre) => ancre.text);
	const resultat = [];
	ancres.forEach((ancre, n) => {
		const fin = ancres[n + 1]?.location ?? mots.length;
		let corps = mots.slice(ancre.location + motsDe(ancre.text).length, fin);
		if (ancre.element === 'h1') {
			resultat.push({ id: null, titre: fragment.meta?.title ?? ancre.text, niveau: 1, mots: retirerSommaire(corps, langue, titres) });
		} else if (ancre.id === 'demos-video') {
			corps = retirerEnTete(corps, [...titresVideos.map(motsDe), motsDe(LIBELLES[langue].playlist)]);
			resultat.at(-1)?.mots.push(...corps);
		} else {
			resultat.push({ id: ancre.id, titre: ancre.text, niveau: Number(ancre.element.slice(1)), mots: corps });
		}
	});
	return resultat.map(({ mots: m, ...section }) => ({ ...section, texte: m.join(' ').trim() }));
}

/** Passages d'une section : la section entière, ou des fenêtres qui se chevauchent si elle est longue. */
export function decouper(texte) {
	const mots = motsDe(texte);
	if (mots.length <= MOTS_MAX_PASSAGE) return mots.length > 0 ? [mots.join(' ')] : [];
	const passages = [];
	for (let debut = 0; debut < mots.length; debut += MOTS_FENETRE - MOTS_CHEVAUCHEMENT) {
		passages.push(mots.slice(debut, debut + MOTS_FENETRE).join(' '));
		if (debut + MOTS_FENETRE >= mots.length) break;
	}
	return passages;
}

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function decoderEntites(texte) {
	return texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, nom) => {
		if (nom[0] === '#') return String.fromCodePoint(nom[1].toLowerCase() === 'x' ? parseInt(nom.slice(2), 16) : Number(nom.slice(1)));
		return ENTITES[nom.toLowerCase()] ?? tout;
	});
}

function attribut(balise, nom) {
	const m = new RegExp(`\\s${nom}="([^"]*)"`).exec(balise);
	return m ? decoderEntites(m[1]) : undefined;
}

/**
 * Vidéos d'une page, lues dans le lecteur rendu par src/components/Videos.astro : une balise
 * `<span data-video data-title data-embed>` par vidéo ; sans `data-embed`, la vidéo n'est pas encore
 * publiée (A_COMPLETER, « Bientôt disponible »). Renvoie aussi tous les titres (pour le nettoyage du texte).
 */
export function extraireVideos(html) {
	const lecteur = /<kb-video-player\b[\s\S]*?<\/kb-video-player>/.exec(html)?.[0] ?? '';
	const videos = [];
	const titres = [];
	for (const [balise] of lecteur.matchAll(/<span\b[^>]*\sdata-video="[^"]*"[^>]*>/g)) {
		const titre = attribut(balise, 'data-title');
		if (titre) titres.push(titre);
		const embed = attribut(balise, 'data-embed');
		if (!titre || !embed) continue;
		const url = new URL(embed);
		const liste = url.searchParams.get('list');
		const id = /^\/embed\/([\w-]+)$/.exec(url.pathname)?.[1];
		if (liste && id === 'videoseries') videos.push({ titre, lien: `https://www.youtube.com/playlist?list=${encodeURIComponent(liste)}` });
		else if (id) videos.push({ titre, lien: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}` });
	}
	const playlist = /<a class="kb-videos__playlist" href="([^"]+)"/.exec(lecteur)?.[1];
	return { videos, titres, playlist: playlist ? decoderEntites(playlist) : undefined };
}

/** Pages exclues : pages de test (noindex, absentes du sitemap). */
export const estExclue = (chemin) => chemin.split('/').includes('_tests');

/**
 * Index complet (sans vecteurs) à partir d'un build public.
 * @param {string} dist dossier du build public (dist/public)
 * @param {{ site: string }} options URL publique du site, pour les liens absolus
 */
export function construireIndex(dist, { site }) {
	const origine = new URL(site).origin;
	const dossier = join(dist, 'pagefind', 'fragment');
	if (!existsSync(dossier)) throw new Error(`Index Pagefind introuvable : ${dossier}. Lancez d'abord npm run build:public.`);
	const pages = [];
	const passages = [];
	const fichiers = readdirSync(dossier).filter((nom) => nom.endsWith('.pf_fragment')).sort();
	const fragments = fichiers.map((nom) => ({ nom, ...lireFragment(readFileSync(join(dossier, nom))) }));
	fragments.sort((a, b) => a.url.localeCompare(b.url));
	for (const fragment of fragments) {
		const chemin = new URL(fragment.url, origine).pathname;
		if (estExclue(chemin)) continue;
		const { langue: langueChemin, module } = analyserChemin(chemin);
		const langue = langueChemin ?? fragment.nom.split('_')[0];
		if (!LANGUES.includes(langue)) throw new Error(`Langue inconnue pour ${chemin} (${fragment.nom})`);
		const fichierHtml = join(dist, chemin, 'index.html');
		if (!existsSync(fichierHtml)) throw new Error(`Page absente du build : ${fichierHtml}`);
		const { videos, titres, playlist } = extraireVideos(readFileSync(fichierHtml, 'utf8'));
		const url = `${origine}${chemin}`;
		const titre = fragment.meta?.title ?? chemin;
		const parties = sections(fragment, langue, titres).map((section) => ({
			...section,
			url: section.id ? `${url}#${encodeURIComponent(section.id)}` : url,
		}));
		const numero = pages.length;
		pages.push({
			url,
			chemin,
			langue,
			module,
			titre,
			sections: parties.map(({ titre: t, niveau, url: u, texte }) => ({ titre: t, niveau, url: u, texte })),
			videos,
			...(playlist ? { playlist } : {}),
		});
		parties.forEach((section, s) => {
			for (const texte of decouper(section.texte)) {
				passages.push({ page: numero, section: s, texte });
			}
		});
	}
	return { version: VERSION_INDEX, site: origine, pages, passages };
}

/** Texte d'un passage tel que le modèle d'embeddings le lit : page, section, puis le texte. */
export function texteAVectoriser(index, passage) {
	const page = index.pages[passage.page];
	const section = page.sections[passage.section];
	const chemin = section.niveau === 1 ? page.titre : `${page.titre} — ${sectionComplete(page, passage.section)}`;
	return `${chemin}\n${passage.texte}`;
}

/** Titre de section avec ses parents (« Mail › Déléguer sa boîte »), d'après les niveaux. */
export function sectionComplete(page, numero) {
	const section = page.sections[numero];
	if (section.niveau === 1) return '';
	const chemin = [section.titre];
	let niveau = section.niveau;
	for (let i = numero - 1; i >= 0 && niveau > 2; i--) {
		if (page.sections[i].niveau < niveau && page.sections[i].niveau > 1) {
			chemin.unshift(page.sections[i].titre);
			niveau = page.sections[i].niveau;
		}
	}
	return chemin.join(' › ');
}
