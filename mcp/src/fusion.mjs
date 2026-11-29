// Fusion par rangs réciproques (Reciprocal Rank Fusion, Cormack et al., 2009) :
// score = Σ poids / (k + rang) sur chaque classement où le document figure (rang à partir de 1).

/**
 * @param {number[][]} classements identifiants classés du meilleur au moins bon, un tableau par méthode
 * @param {{ k?: number, poids?: number[] }} [options] k : constante d'amortissement (60, valeur usuelle) ;
 *   poids : un par classement (1 par défaut)
 * @returns {{ numero: number, score: number, rangs: (number | null)[] }[]}
 */
export function fusionner(classements, { k = 60, poids = [] } = {}) {
	const resultats = new Map();
	classements.forEach((classement, methode) => {
		classement.forEach((numero, i) => {
			if (!resultats.has(numero)) resultats.set(numero, { numero, score: 0, rangs: classements.map(() => null) });
			const resultat = resultats.get(numero);
			if (resultat.rangs[methode] !== null) return;
			resultat.rangs[methode] = i + 1;
			resultat.score += (poids[methode] ?? 1) / (k + i + 1);
		});
	});
	return [...resultats.values()].sort((a, b) => b.score - a.score || a.numero - b.numero);
}
