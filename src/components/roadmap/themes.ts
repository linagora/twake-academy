/** Thèmes des livraisons de la feuille de route, avec leur libellé par langue. */
export const THEMES = {
	ia: { fr: 'IA', en: 'AI' },
	collaboration: { fr: 'Collaboration', en: 'Collaboration' },
	securite: { fr: 'Sécurité', en: 'Security' },
	terminaux: { fr: 'Terminaux', en: 'Devices' },
} as const;

export type Theme = keyof typeof THEMES;
