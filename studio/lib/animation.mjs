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
