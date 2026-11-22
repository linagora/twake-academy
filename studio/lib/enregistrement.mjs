// Vidéo tirée d'un enregistrement d'écran fait hors du studio (un agent IA sur l'ordinateur de Michel) : zone gardée,
// masques, passages accélérés ou figés et calés sur la voix, puis rush.mp4 monté comme un film (ouverture, titres, fin).
import { chronologieAnimation } from './animation.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
// Au-dessus de ce niveau (0-255), un pixel devient blanc : le raisonnement de l'agent, écrit en gris clair (≈ 175),
// disparaît ; le reste est foncé (× 0,45), pour que les lignes d'outils, en gris moyen (≈ 145), restent lisibles.
export const SEUIL_EFFACE = 160;

/** Cadre gardé [x, y, largeur, hauteur] posé dans l'écran du film : proportions conservées, centré, bords blancs. */
export function placement(cadre, ecran) {
	const [x, y, largeur, hauteur] = cadre;
	const echelle = Math.min(ecran.width / largeur, ecran.height / hauteur);
	const l = 2 * Math.round((largeur * echelle) / 2);
	const h = 2 * Math.round((hauteur * echelle) / 2);
	return { x, y, echelle, largeur: l, hauteur: h, dx: Math.round((ecran.width - l) / 2), dy: Math.round((ecran.height - h) / 2) };
}

/** Rectangle de l'enregistrement → boîte de l'écran du film (cible du zoom). */
export function versEcran([x, y, largeur, hauteur], p) {
	return {
		x: Math.round(p.dx + (x - p.x) * p.echelle),
		y: Math.round(p.dy + (y - p.y) * p.echelle),
		width: Math.round(largeur * p.echelle),
		height: Math.round(hauteur * p.echelle),
	};
}

/** Repères des étapes (comme une animation : au moins la durée, et la voix plus 0,6 s), avec leur passage de l'enregistrement. */
export function chronologieEnregistrement({ etapes, voix = {}, cadre, ecran }) {
	const p = placement(cadre, ecran);
	return chronologieAnimation({ etapes, voix }).map((r, i) => {
		const e = etapes[i];
		return { ...r, zoom: Boolean(e.cible), cible: e.cible ? versEcran(e.cible.rect, p) : undefined, source: e.source, fige: e.fige, efface: Boolean(e.efface) };
	});
}

/**
 * Arguments de ffmpeg pour le rush : un passage par étape, accéléré s'il dure plus que l'étape, prolongé sur sa dernière
 * image sinon ; une étape « fige » montre une seule image. Les masques (temps et rectangles de l'enregistrement) sont
 * posés avant le recadrage ; sans de ni a, un masque couvre tout l'enregistrement.
 */
export function argumentsFfmpeg({ fichier, etapes, cadre, masques = [], ecran, sortie, fps = 30 }) {
	const p = placement(cadre, ecran);
	const entrees = [];
	const filtres = etapes.map((e, i) => {
		const duree = r3(e.fin - e.debut);
		const [a, b] = e.fige !== undefined ? [e.fige, r3(e.fige + 0.1)] : e.source;
		const longueur = r3(b - a);
		entrees.push('-ss', String(a), '-t', String(longueur), '-i', fichier);
		const caches = masques
			.filter((m) => (m.de ?? -Infinity) < b && (m.a ?? Infinity) > a)
			.map((m) => {
				const [x, y, l, h] = m.rect;
				const quand = m.de === undefined && m.a === undefined ? '' : `:enable='between(t,${r3((m.de ?? a) - a)},${r3((m.a ?? b) - a)})'`;
				return `drawbox=x=${x}:y=${y}:w=${l}:h=${h}:color=${m.couleur ?? 'white'}:t=fill${quand}`;
			});
		const seuil = `if(gt(val\\,${SEUIL_EFFACE})\\,255\\,val*0.45)`;
		const temps = e.fige === undefined && longueur > duree
			? [`setpts=(PTS-STARTPTS)*${r3(duree / longueur)}`]
			: ['setpts=PTS-STARTPTS', `tpad=stop_mode=clone:stop_duration=${r3(duree - (e.fige === undefined ? longueur : 0))}`];
		return [
			`[${i}:v]format=rgb24`,
			...caches,
			...(e.efface ? [`lutrgb=r='${seuil}':g='${seuil}':b='${seuil}'`] : []),
			`crop=${cadre[2]}:${cadre[3]}:${cadre[0]}:${cadre[1]}`,
			`scale=${p.largeur}:${p.hauteur}:flags=lanczos`,
			`pad=${ecran.width}:${ecran.height}:${p.dx}:${p.dy}:white`,
			...temps,
			`fps=${fps}`,
			`trim=duration=${duree}`,
			`setpts=PTS-STARTPTS[v${i}]`,
		].join(',');
	});
	const concat = `${etapes.map((_, i) => `[v${i}]`).join('')}concat=n=${etapes.length}:v=1:a=0,format=yuv420p[v]`;
	return ['-y', '-v', 'error', ...entrees, '-filter_complex', [...filtres, concat].join(';'), '-map', '[v]', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-an', sortie];
}
