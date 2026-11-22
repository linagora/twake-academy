// Vidéo sans tournage : une scène HyperFrames (studio/animations/<module>/<action>/index.html) rendue en rush.mp4,
// chaque étape durant le temps de sa voix, puis montée comme un film (ouverture, titres, voix, fin).
const r3 = (n) => Math.round(n * 1000) / 1000;

/** Repères des étapes, bout à bout : chacune dure au moins sa durée, et sa voix plus 0,6 s (comme au tournage). */
export function chronologieAnimation({ etapes, voix = {} }) {
	let t = 0;
	let numero = 0;
	return etapes.map((e) => {
		if (!e.suite) numero++;
		const duree = Math.max(e.duree, (voix[e.id]?.duree ?? 0) + 0.6);
		const r = { id: e.id, numero, titre: e.titre, voix: e.voix, zoom: false, debut: r3(t), fin: r3(t + duree) };
		t += duree;
		return r;
	});
}

/** Filtres qui font durer un passage de `longueur` secondes `duree` secondes : accéléré, ou prolongé sur sa dernière image. */
export function ajuster(longueur, duree) {
	return longueur > duree
		? [`setpts=(PTS-STARTPTS)*${r3(duree / longueur)}`]
		: ['setpts=PTS-STARTPTS', `tpad=stop_mode=clone:stop_duration=${r3(duree - longueur)}`];
}

/**
 * Étapes à plans (vidéo qui assemble des films déjà tournés) : chaque plan est une étape d'un autre film, prise dans son
 * rush ; les plans d'une étape se suivent, accélérés ensemble s'ils durent plus que la voix, la dernière image prolongée
 * sinon. Chaque plan devient une sous-étape (même numéro, même titre ; la voix sur la première) qui garde la cible du
 * film, donc son zoom. Les autres étapes montrent la scène. Renvoie les passages du rush et ses repères.
 * films : { 'mail/premiers-pas': { rush, etapes } } (repères des films, dans la langue de la vidéo).
 */
export function assemblage({ chronologie, etapes, films, scene }) {
	const passages = [];
	const reperes = [];
	chronologie.forEach((r, i) => {
		const e = etapes[i];
		const bulle = e.bulle === false ? { bulle: false } : {};
		if (!e.plans) {
			passages.push({ fichier: scene, source: [r.debut, r.fin], duree: r3(r.fin - r.debut) });
			reperes.push({ ...r, ...bulle });
			return;
		}
		const sources = e.plans.map((p) => {
			const film = films[p.film];
			if (!film) throw new Error(`${e.id} : film ${p.film} absent (pas de repères)`);
			const s = film.etapes.find((f) => f.id === p.etape);
			if (!s) throw new Error(`${e.id} : étape « ${p.etape} » absente du film ${p.film}`);
			return { fichier: film.rush, s };
		});
		const duree = r.fin - r.debut;
		const longueur = sources.reduce((t, { s }) => t + s.fin - s.debut, 0);
		const vitesse = Math.max(1, longueur / duree);
		let t = r.debut;
		sources.forEach(({ fichier, s }, j) => {
			const l = s.fin - s.debut;
			const fin = j === sources.length - 1 ? r.fin : t + l / vitesse;
			passages.push({ fichier, source: [r3(s.debut), r3(s.fin)], duree: r3(fin - t) });
			const zoom = e.zoom !== false && s.zoom !== false && Boolean(s.cible);
			reperes.push({ ...r, id: j ? `${r.id}-${j + 1}` : r.id, voix: j ? undefined : r.voix, debut: r3(t), fin: r3(fin), zoom, cible: s.cible, ...bulle });
			t = fin;
		});
	});
	return { passages, reperes };
}

/** Arguments de ffmpeg qui mettent les passages bout à bout (chacun accéléré ou prolongé à sa durée) dans le rush. */
export function argumentsAssemblage({ passages, ecran, sortie, fps = 30 }) {
	const entrees = passages.flatMap(({ fichier, source: [a, b] }) => ['-ss', String(a), '-t', String(r3(b - a)), '-i', fichier]);
	const filtres = passages.map(({ source: [a, b], duree }, i) => [
		`[${i}:v]scale=${ecran.width}:${ecran.height}`,
		...ajuster(r3(b - a), duree),
		`fps=${fps}`,
		`trim=duration=${duree}`,
		`setpts=PTS-STARTPTS[v${i}]`,
	].join(','));
	const concat = `${passages.map((_, i) => `[v${i}]`).join('')}concat=n=${passages.length}:v=1:a=0,format=yuv420p[v]`;
	return ['-y', '-v', 'error', ...entrees, '-filter_complex', [...filtres, concat].join(';'), '-map', '[v]', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-an', sortie];
}

const JETONS = ['{{LANGUE}}', '{{DUREE}}', '{{ETAPES}}'];

/** HTML de la scène : la langue, la durée totale et le début et la fin de chaque étape remplacent les jetons du modèle. */
export function buildAnimation({ modele, locale, etapes }) {
	const manquants = JETONS.filter((j) => !modele.includes(j));
	if (manquants.length) throw new Error(`Modèle d'animation : jeton absent ${manquants.join(', ')}`);
	const temps = Object.fromEntries(etapes.map((e) => [e.id, { debut: e.debut, fin: e.fin }]));
	const html = modele.replaceAll('{{LANGUE}}', locale).replaceAll('{{DUREE}}', String(etapes.at(-1).fin)).replaceAll('{{ETAPES}}', JSON.stringify(temps));
	const inconnu = /\{\{[A-Z_]+\}\}/.exec(html);
	if (inconnu) throw new Error(`Modèle d'animation : jeton inconnu ${inconnu[0]}`);
	return html;
}
