// Les modules de Twake.ai : nom, couleurs (docs/DESIGN.md § 1) et icône.
// L'ordre de ce tableau est celui de l'accueil, du menu et de la vidéothèque.
// Une page de module s'y rattache par son frontmatter `module: <clé>`.

export interface Module {
	key: string;
	/** Nom court (cartes, puces, filtres). */
	name: { fr: string; en: string };
	/** Nom du produit (miniatures vidéo). */
	product: { fr: string; en: string };
	/** Couleur de l'icône et du cercle des miniatures. */
	color: string;
	/** Fond de l'icône. */
	tint: string;
	/** Pastille sur les miniatures (repli : `tint`). */
	pill?: string;
	/** Tracé SVG au trait (viewBox 24). */
	icon: string;
	/** Module annoncé, pas encore disponible : mention « Bientôt disponible » sur sa carte et sa page. */
	bientot?: boolean;
}

/** Ordre de la navigation Rescue et des liens précédent / suivant. */
export const RESCUE_MODULE_ORDER = ['mail', 'chat', 'visio', 'drive', 'office', 'contacts', 'notes', 'agenda', 'space', 'grist', 'docs', 'bigbluebutton'];

export function rescueModuleRank(key: string | undefined): number {
	const index = RESCUE_MODULE_ORDER.indexOf(key ?? '');
	return index < 0 ? RESCUE_MODULE_ORDER.length : index;
}

export const MODULES: Module[] = [
	{
		key: 'space',
		name: { fr: 'Space', en: 'Space' },
		product: { fr: 'Twake Space', en: 'Twake Space' },
		color: '#3E63DD',
		tint: '#EDF1FD',
		pill: '#CCD7FA',
		icon: '<rect x="3" y="3" width="18" height="7" rx="1"/><rect x="3" y="14" width="9" height="7" rx="1"/><rect x="16" y="14" width="5" height="7" rx="1"/>',
		bientot: true,
	},
	{
		key: 'mail',
		name: { fr: 'Mail', en: 'Mail' },
		product: { fr: 'Twake Mail', en: 'Twake Mail' },
		color: '#1971C2',
		tint: '#E8F3FD',
		pill: '#BFDDF7',
		icon: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
	},
	{
		key: 'contacts',
		name: { fr: 'Contacts', en: 'Contacts' },
		product: { fr: 'Twake Contacts', en: 'Twake Contacts' },
		color: '#D6336C',
		tint: '#FFF0F6',
		pill: '#FFDEEB',
		icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v2M8 2v2"/><circle cx="12" cy="11" r="3"/><path d="M7 20a5 5 0 0 1 10 0"/>',
	},
	{
		key: 'agenda',
		name: { fr: 'Agenda', en: 'Calendar' },
		product: { fr: 'Twake Calendar', en: 'Twake Calendar' },
		color: '#D9480F',
		tint: '#FFF4E5',
		pill: '#FFD8C2',
		icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
	},
	{
		key: 'drive',
		name: { fr: 'Drive', en: 'Drive' },
		product: { fr: 'Twake Drive', en: 'Twake Drive' },
		color: '#C2255C',
		tint: '#FCEEF3',
		pill: '#F9C9DA',
		icon: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
	},
	{
		key: 'office',
		name: { fr: 'OnlyOffice', en: 'OnlyOffice' },
		product: { fr: 'OnlyOffice', en: 'OnlyOffice' },
		color: '#0E7C70',
		tint: '#E6F6F4',
		pill: '#BDEBE4',
		icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
	},
	{
		key: 'chat',
		name: { fr: 'Chat', en: 'Chat' },
		product: { fr: 'Twake Chat', en: 'Twake Chat' },
		color: '#6741D9',
		tint: '#F1EDFD',
		pill: '#D9CFFB',
		icon: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
	},
	{
		key: 'visio',
		name: { fr: 'Visio', en: 'Visio' },
		product: { fr: 'Twake Visio', en: 'Twake Visio' },
		color: '#2B8A3E',
		tint: '#E8F5EC',
		pill: '#C3F0CF',
		icon: '<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
	},
	{
		key: 'bigbluebutton',
		name: { fr: 'BigBlueButton', en: 'BigBlueButton' },
		product: { fr: 'BigBlueButton', en: 'BigBlueButton' },
		color: '#9C36B5',
		tint: '#F8F0FC',
		pill: '#EEBEFA',
		icon: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
		bientot: true,
	},
	{
		key: 'docs',
		name: { fr: 'Docs', en: 'Docs' },
		product: { fr: 'Docs', en: 'Docs' },
		color: '#5F3DC4',
		tint: '#F3F0FF',
		pill: '#DCD2FB',
		icon: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
		bientot: true,
	},
	{
		key: 'notes',
		name: { fr: 'Notes', en: 'Notes' },
		product: { fr: 'Twake Notes', en: 'Twake Notes' },
		color: '#B35C00',
		tint: '#FFF9DB',
		pill: '#FFEC99',
		icon: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5Z"/><path d="M15 3v5a1 1 0 0 0 1 1h5"/>',
	},
	{
		key: 'grist',
		name: { fr: 'Grist', en: 'Grist' },
		product: { fr: 'Grist', en: 'Grist' },
		color: '#0B7285',
		tint: '#E6F4F7',
		icon: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
		bientot: true,
	},
];

const BY_KEY = new Map(MODULES.map((module) => [module.key, module]));

export function getModule(key: string | undefined): Module | undefined {
	return key ? BY_KEY.get(key) : undefined;
}

/** Rang d'un module dans l'ordre d'affichage (inconnu : à la fin). */
export function moduleRank(key: string | undefined): number {
	const index = MODULES.findIndex((module) => module.key === key);
	return index === -1 ? MODULES.length : index;
}

/** Texte localisé avec repli sur le français. */
export function localized(text: { fr: string; en?: string; [lang: string]: string | undefined }, locale: string): string {
	return text[locale] ?? text.fr;
}
