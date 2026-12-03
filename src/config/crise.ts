// Accueil « gestion de crise » de la branche de gestion de crise.
// Cas d'usage : à la suite d'un incident, les utilisateurs passent sur Twake.ai pour gérer la crise.
// Les informations propres au client (adresses, nom du salon, assistance) restent à compléter avec lui.
// Les liens visent des pages existantes : un lien dont la page n'est pas dans le build est masqué.

type Texte = { fr: string; en: string };

export const HERO = {
	surtitre: { fr: 'Cellule de crise', en: 'Crisis unit' },
	titre: { fr: 'Gérer la crise avec Twake.ai', en: 'Manage the crisis with Twake.ai' },
	texte: {
		fr: 'À la suite de l’incident, la coordination passe par Twake.ai. Vous trouverez ici les premiers gestes, l’outil adapté à chaque besoin et des guides courts, avec vidéo, pour être opérationnel en quelques minutes.',
		en: 'Following the incident, coordination moves to Twake.ai. Here you will find the first steps, the right tool for each need and short guides, with videos, to get up and running in minutes.',
	} satisfies Texte,
};

/** Encadré « Informations utiles » du héros : à remplir avec le client. */
export const INFOS: { label: Texte; valeur: Texte }[] = [
	{ label: { fr: 'Adresse de connexion', en: 'Sign-in address' }, valeur: { fr: '[À COMPLÉTER]', en: '[TO BE COMPLETED]' } },
	{ label: { fr: 'Salon de crise (Chat)', en: 'Crisis room (Chat)' }, valeur: { fr: '[À COMPLÉTER]', en: '[TO BE COMPLETED]' } },
	{ label: { fr: 'Visio permanente', en: 'Standing video call' }, valeur: { fr: '[À COMPLÉTER]', en: '[TO BE COMPLETED]' } },
	{ label: { fr: 'Points de situation', en: 'Status meetings' }, valeur: { fr: '[À COMPLÉTER]', en: '[TO BE COMPLETED]' } },
];

/** Les premiers gestes, dans l'ordre. */
export const GESTES: { titre: Texte; texte: Texte; path?: string }[] = [
	{
		titre: { fr: 'Se connecter', en: 'Sign in' },
		texte: {
			fr: 'Ouvrez Twake.ai à l’adresse communiquée par la cellule de crise. Modalités de connexion : [À COMPLÉTER].',
			en: 'Open Twake.ai at the address provided by the crisis unit. Sign-in instructions: [TO BE COMPLETED].',
		},
	},
	{
		titre: { fr: 'Rejoindre le salon de crise', en: 'Join the crisis room' },
		texte: {
			fr: 'Rejoignez le salon de crise dans Chat. Modalités d’accès : [À COMPLÉTER].',
			en: 'Join the crisis room in Chat. Access instructions: [TO BE COMPLETED].',
		},
		path: 'guides/salon-crise',
	},
	{
		titre: { fr: 'Rejoindre les points de situation', en: 'Join the status meetings' },
		texte: {
			fr: 'Rejoignez le point de situation en visio. Lien et modalités d’accès : [À COMPLÉTER].',
			en: 'Join the status meeting by video. Link and access instructions: [TO BE COMPLETED].',
		},
		path: 'modules/visio',
	},
	{
		titre: { fr: 'Retrouver les documents de crise', en: 'Find the crisis documents' },
		texte: {
			fr: 'Retrouvez les documents de crise dans Drive. Emplacement : [À COMPLÉTER].',
			en: 'Find the crisis documents in Drive. Location: [TO BE COMPLETED].',
		},
		path: 'modules/drive/retrouver-fichier',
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
export const RECHERCHES: Record<string, { label: string; query: string; module?: string }[]> = {
	fr: [
		{ label: 'Créer un salon', query: 'salon', module: 'chat' },
		{ label: 'Partager son écran', query: 'partager écran', module: 'visio' },
		{ label: 'Lien de partage sécurisé', query: 'lien sécurisé', module: 'drive' },
		{ label: 'Boîte partagée', query: 'boîte partagée', module: 'mail' },
	],
	en: [
		{ label: 'Create a room', query: 'room', module: 'chat' },
		{ label: 'Share your screen', query: 'share screen', module: 'visio' },
		{ label: 'Secure sharing link', query: 'secure link', module: 'drive' },
		{ label: 'Shared mailbox', query: 'shared mailbox', module: 'mail' },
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
		{ type: 'tel', label: { fr: 'Téléphone', en: 'Phone' }, valeur: { fr: '[À COMPLÉTER]', en: '[TO BE COMPLETED]' } },
		{ type: 'email', label: { fr: 'E-mail', en: 'Email' }, valeur: { fr: '[À COMPLÉTER]', en: '[TO BE COMPLETED]' } },
	],
	faq: 'faq',
};

export function texte(value: Texte, locale: string): string {
	return locale === 'en' ? value.en : value.fr;
}
