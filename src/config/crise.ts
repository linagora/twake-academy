// Accueil « gestion de crise » de la branche de gestion de crise.
// Cas d'usage : à la suite d'un incident, les utilisateurs passent sur Twake.ai pour gérer la crise.
// Les informations propres au client (adresses, nom du salon, assistance) restent à compléter avec lui.
// Les liens visent des pages existantes : un lien dont la page n'est pas dans le build est masqué.

type Texte = { fr: string; en: string };

export const CONNEXION = 'https://sso.mintshelter.twake-demo.app';
export const CANAL_DIFFUSION = 'https://chat-mintshelterb67be4.tc-apps.twake.app/rooms/%23informations-de-crise%3Amintshelter.twake-demo.app';
export const DOCUMENTS_CRISE = 'https://adminmintshelterb67be4-drive.twake.app/public?sharecode=FckKOsjZtcxG';
export const ASSISTANCE_EMAIL = 'support@twake.app';
export const ASSISTANCE_HREF = `mailto:${ASSISTANCE_EMAIL}`;
export const ASSISTANCE_TELEPHONE = '+33 972 213 475';
export const ASSISTANCE_TELEPHONE_HREF = 'tel:+33972213475';

export const HERO = {
	surtitre: { fr: 'Cellule de crise', en: 'Crisis unit' },
	titre: { fr: 'Gérer la crise avec Twake.ai', en: 'Manage the crisis with Twake.ai' },
	texte: {
		fr: 'Gestes et guides pour gérer la crise avec une suite collaborative.',
		en: 'First steps and guides to manage a crisis with a collaborative suite.',
	} satisfies Texte,
};

/** Encadré « Informations utiles » du héros : à remplir avec le client. */
export const INFOS: { label: Texte; valeur: Texte; href?: string; note?: Texte; noteHref?: string }[] = [
	{ label: { fr: 'Canal de diffusion (à rejoindre après connexion)', en: 'Broadcast channel (join after signing in)' }, valeur: { fr: 'Rejoindre le canal de crise', en: 'Join the crisis channel' }, href: CANAL_DIFFUSION, note: { fr: 'Se connecter', en: 'Sign in' }, noteHref: CONNEXION },
	{ label: { fr: 'Documents de crise', en: 'Crisis documents' }, valeur: { fr: 'Accéder aux documents de crise', en: 'Access crisis documents' }, href: DOCUMENTS_CRISE },
];

/** Les premiers gestes, dans l'ordre. */
export const GESTES: { titre: Texte; texte: Texte; path?: string; href?: string; action?: Texte; guide?: string }[] = [
	{
		titre: { fr: 'Se connecter à Twake Rescue', en: 'Sign in to Twake Rescue' },
		texte: {
			fr: 'Accédez à votre espace de travail Twake Rescue en vous identifiant via FranceConnect+.',
			en: 'Access your Twake Rescue workspace by signing in with FranceConnect+.',
		},
		href: CONNEXION,
		action: { fr: 'Se connecter', en: 'Sign in' },
		guide: 'connexion',
	},
	{
		titre: { fr: 'Utiliser un canal de diffusion', en: 'Use a broadcast channel' },
		texte: {
			fr: 'Rejoignez le canal de crise pour diffuser des points de situation, recevoir les informations importantes et les consignes.',
			en: 'Join the crisis channel to share situation updates and receive important information and instructions.',
		},
		href: CANAL_DIFFUSION,
		action: { fr: 'Rejoindre le canal de crise', en: 'Join the crisis channel' },
	},
	{
		titre: { fr: 'Retrouver les documents partagés pour la crise', en: 'Find shared crisis documents' },
		texte: {
			fr: 'Retrouvez dans Drive les documents sur la communication et la coordination en situation de crise, les outils collaboratifs Twake Rescue et les bons réflexes à adopter.',
			en: 'Find documents in Drive on crisis communication and coordination, Twake Rescue collaboration tools, and good practices during a crisis.',
		},
		href: DOCUMENTS_CRISE,
		action: { fr: 'Accéder aux documents de crise', en: 'Access crisis documents' },
	},
];

/** « Quel outil pour quel besoin ? » : un besoin, un module, quelques guides. */
export const BESOINS: { module: string; titre: Texte; texte: Texte; guides: string[] }[] = [
	{
		module: 'chat',
		titre: { fr: 'Alerter et échanger en temps réel', en: 'Alert and talk in real time' },
		texte: {
			fr: 'Un salon par sujet, des messages épinglés pour les consignes, des fils pour ne pas noyer les décisions.',
			en: 'One room per topic, pinned messages for instructions, threads so decisions don’t get lost.',
		},
		guides: ['modules/chat/creer-un-salon', 'modules/chat/epingler-rechercher', 'modules/chat/reagir-repondre-thread'],
	},
	{
		module: 'visio',
		titre: { fr: 'Tenir les points de situation', en: 'Hold status meetings' },
		texte: {
			fr: 'Réunir la cellule en quelques secondes, inviter un intervenant extérieur, montrer un tableau de bord.',
			en: 'Gather the unit in seconds, invite an outside participant, show a dashboard.',
		},
		guides: ['modules/visio/planifier-reunion', 'modules/visio/inviter-participants', 'modules/visio/partager-ecran'],
	},
	{
		module: 'mail',
		titre: { fr: 'Informer par écrit', en: 'Inform in writing' },
		texte: {
			fr: 'Diffuser les communiqués, traiter une boîte partagée à plusieurs, laisser un message d’absence.',
			en: 'Send out statements, handle a shared mailbox as a team, set an out-of-office message.',
		},
		guides: ['modules/mail/rediger-repondre-transferer', 'modules/mail/boite-partagee', 'modules/mail/message-absence'],
	},
	{
		module: 'drive',
		titre: { fr: 'Partager les documents', en: 'Share documents' },
		texte: {
			fr: 'Un dossier de crise partagé, des liens sécurisés pour les partenaires, l’historique des versions.',
			en: 'A shared crisis folder, secure links for partners, version history.',
		},
		guides: ['modules/drive/partager-dossier', 'modules/drive/lien-securise', 'modules/drive/versions'],
	},
	{
		module: 'office',
		titre: { fr: 'Rédiger à plusieurs', en: 'Write together' },
		texte: {
			fr: 'Coéditer la main courante ou un communiqué en direct, puis l’exporter en PDF.',
			en: 'Co-edit the log or a statement live, then export it to PDF.',
		},
		guides: ['modules/bureautique/coediter', 'modules/bureautique/exporter-pdf'],
	},
	{
		module: 'agenda',
		titre: { fr: 'Planifier les points de crise', en: 'Schedule crisis meetings' },
		texte: {
			fr: 'Points de situation récurrents, salle réservée pour la cellule, agenda partagé de la crise.',
			en: 'Recurring status meetings, a room booked for the unit, a shared crisis calendar.',
		},
		guides: ['modules/agenda/rendez-vous-recurrent', 'modules/agenda/reserver-salle', 'modules/agenda/partager-agenda'],
	},
	{
		module: 'contacts',
		titre: { fr: 'Joindre les bons interlocuteurs', en: 'Reach the right people' },
		texte: {
			fr: 'Retrouver un contact, partager le carnet d’adresses de la cellule de crise.',
			en: 'Find a contact, share the crisis unit’s address book.',
		},
		guides: ['modules/contacts/rechercher-contact', 'modules/contacts/partager-carnet'],
	},
	{
		module: 'notes',
		titre: { fr: 'Prendre des notes', en: 'Take notes' },
		texte: { fr: 'Créer une note pour conserver les informations utiles.', en: 'Create a note to keep useful information.' },
		guides: ['modules/notes/creer-une-note'],
	},
	{
		module: 'grist',
		titre: { fr: 'Suivre les actions', en: 'Track actions' },
		texte: {
			fr: 'Un tableau des actions avec responsable et statut, trié et filtré pour chaque point de situation.',
			en: 'An action table with owner and status, sorted and filtered for each status meeting.',
		},
		guides: ['modules/grist/colonne-a-choix', 'modules/grist/trier-filtrer'],
	},
];

/** Recherches proposées sous le champ de recherche. */
export const RECHERCHES: Record<string, { label: string; path: string; module: string }[]> = {
	fr: [
		{ label: 'Envoyer un message instantané', path: 'modules/chat/reagir-repondre-thread', module: 'chat' },
		{ label: 'Rejoindre une visio', path: 'modules/visio/inviter-participants', module: 'visio' },
		{ label: 'Envoyer un e-mail', path: 'modules/mail/rediger-repondre-transferer', module: 'mail' },
		{ label: 'Accéder aux documents partagés', path: 'modules/drive/retrouver-fichier', module: 'drive' },
		{ label: 'Coéditer un tableau ou document', path: 'modules/bureautique/coediter', module: 'office' },
	],
	en: [
		{ label: 'Send an instant message', path: 'modules/chat/reagir-repondre-thread', module: 'chat' },
		{ label: 'Join a video meeting', path: 'modules/visio/inviter-participants', module: 'visio' },
		{ label: 'Send an email', path: 'modules/mail/rediger-repondre-transferer', module: 'mail' },
		{ label: 'Access shared documents', path: 'modules/drive/retrouver-fichier', module: 'drive' },
		{ label: 'Co-edit a spreadsheet or document', path: 'modules/bureautique/coediter', module: 'office' },
	],
};

/** Vidéos de l'accueil : la première vidéo de chaque module, dans cet ordre. */
export const VIDEOS_CRISE = { modules: ['chat', 'visio', 'drive', 'mail', 'agenda'], count: 5 };

/** Bandeau « Besoin d'aide ? » : contacts d'assistance du client. */
export const AIDE = {
	titre: { fr: 'Besoin d’aide ?', en: 'Need help?' },
	texte: {
		fr: 'Accès impossible, compte bloqué, question sur un outil : contactez l’assistance.',
		en: 'Can’t sign in, account locked, question about a tool: contact support.',
	},
	contacts: [
		{ label: { fr: 'E-mail', en: 'Email' }, valeur: { fr: ASSISTANCE_EMAIL, en: ASSISTANCE_EMAIL }, href: ASSISTANCE_HREF },
		{ label: { fr: 'Téléphone', en: 'Phone' }, valeur: { fr: ASSISTANCE_TELEPHONE, en: ASSISTANCE_TELEPHONE }, href: ASSISTANCE_TELEPHONE_HREF },
	],
	faq: 'faq',
};

export function texte(value: Texte, locale: string): string {
	return locale === 'en' ? value.en : value.fr;
}
