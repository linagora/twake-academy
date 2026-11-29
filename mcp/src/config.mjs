// Réglages du serveur MCP de Twake Academy.

export const SITE_PAR_DEFAUT = 'https://twake-academy.twake.app';

/**
 * Modèle d'embeddings multilingue (français, anglais), version ONNX de intfloat/multilingual-e5-small
 * (licence MIT) préparée pour transformers.js. Téléchargé à la construction de l'image, à cette
 * révision, puis vérifié fichier par fichier (SHA-256) : rien n'est téléchargé à l'exécution.
 */
export const MODELE = {
	id: 'Xenova/multilingual-e5-small',
	revision: '761b726dd34fb83930e26aab4e9ac3899aa1fa78',
	dtype: 'q8',
	dimension: 384,
	fichiers: {
		'config.json': 'cb99455288675345e1a4f411438d5d0adbba5fbd3a67ea4fb03c015433b996c1',
		'tokenizer.json': '0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39',
		'tokenizer_config.json': 'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b',
		'special_tokens_map.json': 'd05497f1da52c5e09554c0cd874037a083e1dc1b9cfd48034d1c717f1afc07a7',
		'onnx/model_quantized.onnx': 'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193',
	},
	/** Préfixes attendus par la famille e5. */
	prefixes: { question: 'query: ', passage: 'passage: ' },
};

/** Limites des outils. */
export const LIMITES = {
	question: 500,
	resultatsParDefaut: 8,
	resultatsMax: 20,
	/** Candidats retenus par chaque méthode avant la fusion. */
	candidats: 50,
	/** Fusion par rangs réciproques : constante (valeur usuelle) et poids de chaque méthode. */
	rrfK: 60,
	poids: { mots: 0.5, sens: 1 },
	/** Passages d'une même page dans une réponse, au plus (pour varier les pages proposées). */
	passagesParPage: 2,
	/** Taille maximale d'une requête HTTP (octets). */
	corps: 64 * 1024,
};
