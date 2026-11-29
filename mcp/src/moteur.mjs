// Moteur de recherche hybride sur l'index : BM25 (mots exacts) + similarité des embeddings (sens),
// fusionnés par rangs réciproques. Filtres de langue et de module appliqués avant le classement.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Bm25 } from './bm25.mjs';
import { LIMITES, MODELE } from './config.mjs';
import { VERSION_INDEX, sectionComplete } from './extraction.mjs';
import { fusionner } from './fusion.mjs';
import { devinerLangue } from './texte.mjs';

/** Erreur à renvoyer telle quelle à l'appelant de l'outil. */
export class ErreurOutil extends Error {}

/**
 * Chemin d'une page du site public à partir d'une URL absolue ou d'un chemin (`/fr/faq/`).
 * Ancre et paramètres ignorés. Toute URL d'un autre hôte est refusée.
 */
export function resoudreUrl(entree, site) {
	const origine = new URL(site);
	let url;
	try {
		url = new URL(String(entree).trim(), `${origine.origin}/`);
	} catch {
		throw new ErreurOutil(`URL invalide : ${entree}`);
	}
	if (!['https:', 'http:'].includes(url.protocol) || url.hostname !== origine.hostname || (url.port && url.port !== origine.port)) {
		throw new ErreurOutil(`URL refusée : seules les pages du site public ${origine.origin} sont lisibles.`);
	}
	let chemin;
	try {
		chemin = decodeURI(url.pathname);
	} catch {
		throw new ErreurOutil(`URL invalide : ${entree}`);
	}
	chemin = chemin.replace(/\/index\.html$/, '/');
	return chemin.endsWith('/') ? chemin : `${chemin}/`;
}

/** Index (index.json) et vecteurs (vecteurs.bin, vecteurs.json) d'un dossier ; vecteurs facultatifs. */
export function chargerIndex(dossier, { exigerVecteurs = true } = {}) {
	const brut = readFileSync(join(dossier, 'index.json'));
	const index = JSON.parse(brut.toString('utf8'));
	if (index.version !== VERSION_INDEX) throw new Error(`Version d'index inattendue : ${index.version} (attendue : ${VERSION_INDEX})`);
	const fichierMeta = join(dossier, 'vecteurs.json');
	if (!existsSync(fichierMeta)) {
		if (exigerVecteurs) throw new Error(`Vecteurs absents de ${dossier} : lancez npm run vectoriser.`);
		return { index, vecteurs: null };
	}
	const meta = JSON.parse(readFileSync(fichierMeta, 'utf8'));
	const empreinte = createHash('sha256').update(brut).digest('hex');
	if (meta.index !== empreinte) throw new Error('vecteurs.bin ne correspond pas à index.json : relancez npm run vectoriser.');
	if (meta.modele !== MODELE.id || meta.revision !== MODELE.revision || meta.dtype !== MODELE.dtype) {
		throw new Error(`Vecteurs calculés avec ${meta.modele}@${meta.revision} (${meta.dtype}), modèle attendu ${MODELE.id}@${MODELE.revision} (${MODELE.dtype}).`);
	}
	const binaire = readFileSync(join(dossier, 'vecteurs.bin'));
	const vecteurs = new Float32Array(binaire.buffer, binaire.byteOffset, binaire.byteLength / 4);
	if (vecteurs.length !== index.passages.length * meta.dimension) throw new Error('vecteurs.bin : taille inattendue.');
	return { index, vecteurs, dimension: meta.dimension };
}

export class Moteur {
	/**
	 * @param {object} index contenu de index.json
	 * @param {{ vecteurs?: Float32Array | null, dimension?: number, encoder?: (question: string) => Promise<Float32Array> }} [options]
	 *   sans vecteurs ni encodeur, la recherche se fait par mots seulement
	 */
	constructor(index, { vecteurs = null, dimension = MODELE.dimension, encoder = null } = {}) {
		this.index = index;
		this.site = index.site;
		this.vecteurs = vecteurs;
		this.dimension = dimension;
		this.encoder = vecteurs && encoder ? encoder : null;
		this.pagesParChemin = new Map(index.pages.map((page) => [page.chemin, page]));
		this.sections = index.passages.map((passage) => sectionComplete(index.pages[passage.page], passage.section));
		this.bm25 = new Bm25(
			index.passages.map((passage, i) => {
				const { titre } = index.pages[passage.page];
				return `${titre} ${this.sections[i]} ${titre} ${this.sections[i]} ${passage.texte}`;
			})
		);
		this.modules = [...new Set(index.pages.map((page) => page.module).filter(Boolean))].sort();
	}

	/**
	 * Passages les plus pertinents pour une question.
	 * @param {{ question: string, langue?: 'fr' | 'en', module?: string, limite?: number }} demande
	 */
	async rechercher({ question, langue, module, limite = LIMITES.resultatsParDefaut }) {
		const texte = question.trim();
		if (!texte) throw new ErreurOutil('Question vide.');
		if (texte.length > LIMITES.question) throw new ErreurOutil(`Question trop longue (${LIMITES.question} caractères au plus).`);
		if (module && !this.modules.includes(module)) throw new ErreurOutil(`Module inconnu : ${module}. Modules : ${this.modules.join(', ')}.`);
		const nombre = Math.min(Math.max(1, Math.trunc(limite)), LIMITES.resultatsMax);
		const langueRetenue = langue ?? devinerLangue(texte);
		const garder = (numero) => {
			const page = this.index.pages[this.index.passages[numero].page];
			return (!langueRetenue || page.langue === langueRetenue) && (!module || page.module === module);
		};

		const classements = [this.bm25.chercher(texte, { garder, limite: LIMITES.candidats }).map((r) => r.numero)];
		if (this.encoder) classements.push(this.prochesVoisins(await this.encoder(texte), garder));
		const poids = [LIMITES.poids.mots, LIMITES.poids.sens];
		const vus = new Set();
		const parPage = new Map();
		const passages = [];
		for (const { numero, score } of fusionner(classements, { k: LIMITES.rrfK, poids })) {
			const passage = this.index.passages[numero];
			const page = this.index.pages[passage.page];
			const section = page.sections[passage.section];
			if (vus.has(section.url) || (parPage.get(page) ?? 0) >= LIMITES.passagesParPage) continue;
			vus.add(section.url);
			parPage.set(page, (parPage.get(page) ?? 0) + 1);
			passages.push({
				titre: page.titre,
				section: this.sections[numero] || null,
				extrait: passage.texte,
				url: section.url,
				langue: page.langue,
				module: page.module,
				score: Math.round(score * 10000) / 10000,
			});
			if (passages.length === nombre) break;
		}
		return { langue: langueRetenue, passages };
	}

	/** Passages les plus proches d'un vecteur (produit scalaire de vecteurs normés = cosinus). */
	prochesVoisins(requete, garder) {
		const { dimension, vecteurs } = this;
		const scores = [];
		for (let numero = 0; numero < this.index.passages.length; numero++) {
			if (!garder(numero)) continue;
			let produit = 0;
			const debut = numero * dimension;
			for (let d = 0; d < dimension; d++) produit += vecteurs[debut + d] * requete[d];
			scores.push([numero, produit]);
		}
		return scores
			.sort((a, b) => b[1] - a[1] || a[0] - b[0])
			.slice(0, LIMITES.candidats)
			.map(([numero]) => numero);
	}

	/** Page du site public, d'après son URL. */
	page(url) {
		const chemin = resoudreUrl(url, this.site);
		const page = this.pagesParChemin.get(chemin);
		if (!page) throw new ErreurOutil(`Page inconnue du site public : ${this.site}${chemin}. Cherchez-la avec l'outil rechercher.`);
		const autre = this.pagesParChemin.get(chemin.replace(/^\/(fr|en)\//, (_, l) => `/${l === 'fr' ? 'en' : 'fr'}/`));
		return { ...page, traduction: autre && autre !== page ? autre.url : null };
	}

	/** Vidéos publiées, avec leur page. */
	videos({ module, langue } = {}) {
		if (module && !this.modules.includes(module)) throw new ErreurOutil(`Module inconnu : ${module}. Modules : ${this.modules.join(', ')}.`);
		return this.index.pages
			.filter((page) => (!langue || page.langue === langue) && (!module || page.module === module))
			.flatMap((page) => page.videos.map((video) => ({ ...video, page: page.url, titrePage: page.titre, langue: page.langue, module: page.module })));
	}
}
