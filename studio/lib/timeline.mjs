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
		zoom: e.zoom,
		bulle: e.bulle,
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
	// Un sous-titre par voix, sinon un par étape numérotée : les gestes « suite » sans voix prolongent le précédent.
	const cues = [];
	timeline.etapes.forEach((e, i) => {
		const precedente = timeline.etapes[i - 1];
		if (e.voix) cues.push({ debut: e.voix.debut, fin: e.fin, texte: e.voix.texte });
		else if (!precedente || precedente.numero !== e.numero || !cues.length) cues.push({ debut: e.debut, fin: e.fin, texte: `${e.numero}. ${e.titre}` });
		else cues.at(-1).fin = e.fin;
	});
	const lignes = cues.map((c, i) => {
		const fin = Math.min(c.fin, cues[i + 1]?.debut ?? c.fin);
		return `${i + 1}\n${horodatage(c.debut)} --> ${horodatage(fin)}\n${c.texte}\n`;
	});
	return `WEBVTT\n\n${lignes.join('\n')}`;
}
