// Encodeur de phrases : multilingual-e5-small (ONNX, quantifié 8 bits) par transformers.js, hors ligne.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { MODELE } from './config.mjs';

/**
 * Charge le modèle depuis `dossier` (rempli par scripts/telecharger-modele.mjs) ; aucun accès réseau.
 * @param {{ dossier: string, threads?: number }} options
 * @returns {Promise<(textes: string[], type: 'question' | 'passage') => Promise<Float32Array[]>>}
 */
export async function chargerEncodeur({ dossier, threads = 1 }) {
	const modele = join(dossier, MODELE.id, 'onnx', 'model_quantized.onnx');
	if (!existsSync(modele)) throw new Error(`Modèle absent : ${modele}. Lancez npm run modele.`);
	const { env, pipeline } = await import('@huggingface/transformers');
	env.allowRemoteModels = false;
	env.allowLocalModels = true;
	env.localModelPath = dossier;
	env.useFSCache = false;
	env.useBrowserCache = false;
	const extracteur = await pipeline('feature-extraction', MODELE.id, {
		dtype: MODELE.dtype,
		local_files_only: true,
		session_options: { intraOpNumThreads: threads, interOpNumThreads: 1 },
	});
	return async (textes, type) => {
		const prefixe = MODELE.prefixes[type];
		const sortie = await extracteur(
			textes.map((texte) => prefixe + texte),
			{ pooling: 'mean', normalize: true }
		);
		const [nombre, dimension] = sortie.dims;
		if (dimension !== MODELE.dimension) throw new Error(`Dimension inattendue : ${dimension}`);
		const donnees = sortie.data;
		const vecteurs = Array.from({ length: nombre }, (_, i) => Float32Array.from(donnees.subarray(i * dimension, (i + 1) * dimension)));
		sortie.dispose?.();
		return vecteurs;
	};
}
