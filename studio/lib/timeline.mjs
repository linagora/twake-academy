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

/**
 * Texte d'une voix longue (paragraphe dit d'un trait) découpé en sous-titres d'au plus `max` caractères : par phrase
 * (point, point-virgule, point d'interrogation ou d'exclamation, guillemet fermant compris), une phrase trop longue par
 * membre de phrase (virgule), les morceaux courts regroupés. Un texte court reste entier.
 */
export function decouperSousTitre(texte, max = 100) {
	if (texte.length <= max) return [texte];
	const phrases = texte.split(/(?<=[.;!?…](?:\s?[»"”])?)\s+(?![»"”])/).filter(Boolean);
	const parties = phrases.flatMap((p) => (p.length > max ? p.split(/(?<=,)\s+/) : [p]));
	const morceaux = [];
	for (const p of parties) {
		if (morceaux.length && morceaux.at(-1).length + 1 + p.length <= max) morceaux[morceaux.length - 1] += ` ${p}`;
		else morceaux.push(p);
	}
	return morceaux;
}

export function toVtt(timeline) {
	// Un sous-titre par voix, sinon un par étape numérotée : les gestes « suite » sans voix (et les plans d'une étape
	// d'animation) prolongent le précédent. Un carton d'animation sans voix (bulle: false) porte son texte à l'écran :
	// aucun sous-titre. Une voix longue est découpée (decouperSousTitre), chaque morceau affiché pendant une part de la
	// voix proportionnelle à sa longueur ; le dernier dure jusqu'à la fin de l'étape.
	const cues = [];
	let numeroCue;
	timeline.etapes.forEach((e) => {
		if (e.voix) {
			const morceaux = decouperSousTitre(e.voix.texte);
			const total = morceaux.reduce((n, m) => n + m.length, 0);
			let t = e.voix.debut;
			morceaux.forEach((m, i) => {
				const fin = i === morceaux.length - 1 ? e.fin : r3(t + (e.voix.duree * m.length) / total);
				cues.push({ debut: t, fin, texte: m });
				t = fin;
			});
		} else if (cues.length && numeroCue === e.numero) cues.at(-1).fin = e.fin;
		else if (e.bulle !== false) cues.push({ debut: e.debut, fin: e.fin, texte: `${e.numero}. ${e.titre}` });
		else return;
		numeroCue = e.numero;
	});
	const lignes = cues.map((c, i) => {
		const fin = Math.min(c.fin, cues[i + 1]?.debut ?? c.fin);
		return `${i + 1}\n${horodatage(c.debut)} --> ${horodatage(fin)}\n${c.texte}\n`;
	});
	return `WEBVTT\n\n${lignes.join('\n')}`;
}
