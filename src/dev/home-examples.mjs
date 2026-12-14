const text = (fr, en) => ({ fr, en });
const base = () => ({
	nom: text('Organisation exemple', 'Example organisation'),
	groupe: 'exemple',
	modules: ['mail', 'chat', 'ia'],
	accueil: text('Bienvenue dans votre espace documentaire.', 'Welcome to your documentation space.'),
	liens: {
		modules: { page: 'modules' },
		videos: { page: 'videos' },
		administration: { page: 'administration' },
		migration: { page: 'deployer/methodologie-migration' },
		nouveautes: { page: 'nouveautes' },
		faq: { page: 'faq' },
		twake: { url: 'https://twake.ai' },
	},
	navigation: { header: [{ cle: 'mySpace' }, { cle: 'why' }, { cle: 'features' }, { cle: 'mcp' }, { cle: 'videos' }] },
	hero: {
		disposition: 'modules',
		titre: text('Base de connaissance de la suite collaborative Twake.ai', 'Twake.ai collaborative suite knowledge base'),
		description: text('Retrouvez les guides et démonstrations de vos outils collaboratifs.', 'Find guides and demonstrations for your collaboration tools.'),
		couleur_fond: '#102249', couleur_titre: '#ffffff', couleur_texte: '#dce6f6', recherche: true,
		recherches_frequentes: { actif: true, titre: text('Recherches fréquentes', 'Popular searches'), elements: [{ titre: text('Consulter les guides', 'Browse the guides'), lien: 'modules' }] },
	},
	page_accueil: { blocs: [
		{ id: 'hero', type: 'hero' },
		{ id: 'modules', type: 'grille-modules', surtitre: text('Explorer par module', 'Explore by module'), titre: text('Vos modules', 'Your modules'), description: text('Retrouvez les fonctionnalités de vos outils.', 'Explore the features of your tools.'), colonnes: 5 },
		{ id: 'videos', type: 'multimedia', surtitre: text('Démos vidéo', 'Video demos'), titre: text('Voir chaque fonction en action', 'See each feature in action'), videos_automatiques: true, lien_bibliotheque: 'videos' },
		{ id: 'parcours', type: 'cartes-editoriales', surtitre: text('Parcours', 'Learning paths'), titre: text('Par où commencer ?', 'Where to start?'), colonnes: 3, couleur_fond: '#f5f6f8', elements: [
			{ surtitre: text('Utilisateurs', 'Users'), titre: text('Je découvre Twake.ai', 'Discover Twake.ai'), description: text('Les premiers pas dans chaque module, avec une courte vidéo à chaque étape.', 'Get started with each module, with a short video for each step.'), libelle_lien: text('Commencer le parcours', 'Start the learning path'), lien: 'modules' },
			{ surtitre: text('Administrateurs', 'Administrators'), titre: text('J’administre la plateforme', 'Administer the platform'), description: text('Tableau de bord, droits, messagerie, fédération d’identité avec Twake IAM.', 'Dashboard, permissions, messaging and identity federation with Twake IAM.'), libelle_lien: text('Voir les guides d’administration', 'View administration guides'), lien: 'administration' },
			{ surtitre: text('DSI et décideurs', 'IT leaders and decision makers'), titre: text('Je prépare une migration', 'Prepare a migration'), description: text('Architecture, méthodologie et outillage de migration, bascule en bloc ou par vagues, exploitation.', 'Architecture, migration methods and tools, cutover and operations.'), libelle_lien: text('Lire le guide de migration', 'Read the migration guide'), lien: 'migration', couleur_fond: '#102249', couleur_titre: '#ffffff', couleur_texte: '#ffffff', couleur_liens: '#ffffff' },
		] },
	] },
	footer: {
		logo: 'linagora',
		description: text('Souveraineté numérique. Logiciels libres. Impacts durables.', 'Digital sovereignty. Free software. Lasting impact.'),
		colonnes: [
			{ titre: text('Base de connaissance', 'Knowledge base'), liens: [
				{ titre: text('Fonctionnalités', 'Features'), lien: 'modules' },
				{ titre: text('Vidéos', 'Videos'), lien: 'videos' },
				{ titre: text('Nouveautés', 'What’s new'), lien: 'nouveautes' },
				{ titre: text('Questions fréquentes', 'Frequently asked questions'), lien: 'faq' },
			] },
			{ titre: text('Twake', 'Twake'), liens: [{ titre: text('twake.ai', 'twake.ai'), lien: 'twake' }] },
		],
	},
});
const cible = base();
const complet = base();
complet.modules = 'tous';
complet.page_accueil.blocs.splice(2, 0, {
	id: 'image-space', type: 'image', image: { fichier: 'media/twake-space.jpg', texte_alternatif: text('Interface Twake Space', 'Twake Space interface') }, affichage: 'conteneur', largeur: '100%', largeur_max: '1200px', hauteur: 'auto', ajustement: 'contain', alignement: 'centre', espacement_haut: '24px', espacement_bas: '24px', arrondi: '12px', ombre: 'discrete',
});
export const examples = [
	{ id: 'cible', title: 'Espace documentaire ciblé', description: 'Trois modules, des démonstrations et des parcours.', config: cible },
	{ id: 'complet', title: 'Espace documentaire complet', description: 'Tous les modules et une image indépendante.', config: complet },
];

/** Sections à fusionner dans une configuration existante, qui conserve ses modules. */
export const compositionFor = (config) => ({
	accueil: config.accueil,
	liens: config.liens,
	hero: config.hero,
	page_accueil: config.page_accueil,
	navigation: config.navigation,
	footer: config.footer,
});
