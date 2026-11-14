// Chronologie du montage (ouverture, écran filmé, fin) et sous-titres WebVTT calés sur les étapes.
const r3 = (n) => Math.round(n * 1000) / 1000;

export function buildTimeline({ reperes, dureeRush, intro = 3, outro = 3, voix = {} }) {
	const etapes = reperes.etapes.map((e) => ({
		id: e.id,
		numero: e.numero,
		titre: e.titre,
		debut: r3(intro + e.debut),
		fin: r3(intro + e.fin),
		cible: e.cible,
		voix: voix[e.id] ? { fichier: voix[e.id].fichier, debut: r3(intro + e.debut + 0.2), duree: voix[e.id].duree, texte: e.voix } : undefined,
	}));
	return { total: r3(intro + dureeRush + outro), intro, ecran: { debut: intro, duree: dureeRush }, fin: { debut: r3(intro + dureeRush), duree: outro }, etapes };
}

const horodatage = (s) => {
	const ms = Math.round(s * 1000);
	const p = (n, w = 2) => String(n).padStart(w, '0');
	return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
};

export function toVtt(timeline) {
	const cues = timeline.etapes.map((e, i) => {
		const debut = e.voix?.debut ?? e.debut;
		const suivante = timeline.etapes[i + 1];
		const fin = Math.min(e.fin, suivante ? (suivante.voix?.debut ?? suivante.debut) : e.fin);
		return `${i + 1}\n${horodatage(debut)} --> ${horodatage(fin)}\n${e.voix?.texte ?? `${e.numero}. ${e.titre}`}\n`;
	});
	return `WEBVTT\n\n${cues.join('\n')}`;
}
