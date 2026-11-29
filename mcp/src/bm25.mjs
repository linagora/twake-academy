// BM25 (Okapi) en mémoire : la recherche par mots exacts.

import { mots } from './texte.mjs';

export class Bm25 {
	/**
	 * @param {string[]} documents texte de chaque document (titre et section compris)
	 * @param {{ k1?: number, b?: number }} [reglages]
	 */
	constructor(documents, { k1 = 1.2, b = 0.75 } = {}) {
		this.k1 = k1;
		this.b = b;
		this.longueurs = new Float64Array(documents.length);
		/** mot → [document, fréquence][] */
		this.postings = new Map();
		documents.forEach((texte, numero) => {
			const frequences = new Map();
			for (const mot of mots(texte)) frequences.set(mot, (frequences.get(mot) ?? 0) + 1);
			this.longueurs[numero] = [...frequences.values()].reduce((a, n) => a + n, 0);
			for (const [mot, n] of frequences) {
				if (!this.postings.has(mot)) this.postings.set(mot, []);
				this.postings.get(mot).push([numero, n]);
			}
		});
		this.moyenne = documents.length ? this.longueurs.reduce((a, n) => a + n, 0) / documents.length : 0;
	}

	/**
	 * Documents classés par score décroissant (score > 0 seulement).
	 * @param {string} question
	 * @param {{ garder?: (numero: number) => boolean, limite?: number }} [options]
	 * @returns {{ numero: number, score: number }[]}
	 */
	chercher(question, { garder = () => true, limite = Infinity } = {}) {
		const total = this.longueurs.length;
		const scores = new Map();
		for (const mot of new Set(mots(question))) {
			const liste = this.postings.get(mot);
			if (!liste) continue;
			const idf = Math.log(1 + (total - liste.length + 0.5) / (liste.length + 0.5));
			for (const [numero, n] of liste) {
				if (!garder(numero)) continue;
				const norme = this.k1 * (1 - this.b + (this.b * this.longueurs[numero]) / this.moyenne);
				scores.set(numero, (scores.get(numero) ?? 0) + (idf * n * (this.k1 + 1)) / (n + norme));
			}
		}
		return [...scores]
			.map(([numero, score]) => ({ numero, score }))
			.sort((a, b) => b.score - a.score || a.numero - b.numero)
			.slice(0, limite);
	}
}
