// Correspondance entre la présentation V7 (Twake.ai - presentation generale FULL - FR/EN V7.pptx) et les gabarits.
// Les formes se désignent par leur nom, unique dans chaque diapo (les identifiants diffèrent entre FR et EN).

export const GABARITS = [
	{
		diapo: 1,
		nom: 'couverture',
		reperes: {
			'TextBox 3': '{{t.devise}}',
			'TextBox 4': '{{surtitre}}',
			'TextBox 5': ['{{titre}}', '{{accent}}'],
			'TextBox 6': '{{texte}}',
			'TextBox 10': '{{t.pilier_1}}',
			'TextBox 13': '{{t.pilier_2}}',
			'TextBox 17': '{{t.pilier_3}}',
			'TextBox 21': '{{t.pilier_4}}',
		},
	},
	{
		diapo: 16,
		nom: 'intercalaire',
		reperes: { 'TextBox 4': '{{t.devise}}', 'TextBox 5': '{{numero}}', 'TextBox 7': '{{titre}}', 'TextBox 8': '{{sous_titre}}' },
		noms: { 'Picture 2': 'si:photo' },
	},
	{
		diapo: 22,
		nom: 'module-3',
		// La liste à puces de Drive, à la place du texte de Mail, pour les pages qui renseignent `points`.
		importer: [{ depuis: 27, forme: 'TextBox 6', nom: 'si:points', place: 'TextBox 6' }],
		reperes: {
			Titre: '{{titre}}',
			'Sous-titre': '{{sous_titre}}',
			'TextBox 6': '{{texte}}',
			'si:points': '{{points}}',
			'TextBox 12': '{{legendes.1}}',
			'TextBox 13': '{{legendes.2}}',
			'TextBox 17': '{{cartes.1.titre}}',
			'TextBox 18': '{{cartes.1.texte}}',
			'TextBox 22': '{{cartes.2.titre}}',
			'TextBox 23': '{{cartes.2.texte}}',
			'TextBox 27': '{{cartes.3.titre}}',
			'TextBox 28': '{{cartes.3.texte}}',
		},
		noms: {
			'TextBox 6': 'si:texte',
			'Logo Twake Mail': '{{logo}}',
			'Picture 10': '{{images.1}}',
			'Picture 11': '{{images.2}}',
			'Picture 21': '{{cartes.1.icone}}',
			'Picture 16': '{{cartes.2.icone}}',
			'Picture 26': '{{cartes.3.icone}}',
		},
		supprimer: ['Picture 7', 'Picture 8'], // logos Apache James, propres à la page Mail
	},
	{
		diapo: 27,
		nom: 'module-4',
		// Le texte de Mail, à la place de la liste à puces de Drive, pour les pages qui renseignent `texte`.
		importer: [{ depuis: 22, forme: 'TextBox 6', nom: 'si:texte', place: 'TextBox 6' }],
		reperes: {
			Titre: '{{titre}}',
			'Sous-titre': '{{sous_titre}}',
			'TextBox 6': '{{points}}',
			'si:texte': '{{texte}}',
			'TextBox 8': '{{encart.titre}}',
			'TextBox 9': ['{{encart.valeur}}', '{{encart.texte}}'],
			'TextBox 16': '{{legendes.1}}',
			'TextBox 17': '{{legendes.2}}',
			'TextBox 21': '{{cartes.1.titre}}',
			'TextBox 22': '{{cartes.1.texte}}',
			'TextBox 26': '{{cartes.2.titre}}',
			'TextBox 27': '{{cartes.2.texte}}',
			'TextBox 31': '{{cartes.3.titre}}',
			'TextBox 32': '{{cartes.3.texte}}',
			'TextBox 36': '{{cartes.4.titre}}',
			'TextBox 37': '{{cartes.4.texte}}',
		},
		noms: {
			'TextBox 6': 'si:points',
			'Rounded Rectangle 7': 'si:encart',
			'TextBox 8': 'si:encart',
			'TextBox 9': 'si:encart',
			'Logo Twake Drive': '{{logo}}',
			'Picture 14': '{{images.1}}',
			'Picture 15': '{{images.2}}',
			'Picture 20': '{{cartes.1.icone}}',
			'Picture 25': '{{cartes.2.icone}}',
			'Picture 30': '{{cartes.3.icone}}',
			'Picture 35': '{{cartes.4.icone}}',
		},
		// Pastilles et logos des systèmes de la carte « Multiplateforme », propres à la page Drive.
		supprimer: ['Rectangle 38', 'Rectangle 39', 'Rectangle 40', 'Rectangle 41', 'Picture 42', 'Picture 43', 'Picture 44', 'Picture 45', 'Picture 46'],
	},
];

export const FIXES = [
	{
		diapo: 53,
		// Le numéro de page est un champ automatique (a:fld slidenum) : gardé tel quel.
		sortie: {
			fr: 'src/content/docs/fr/technologie/twake-iam/schema.pptx',
			en: 'src/content/docs/en/technologie/twake-iam/schema.pptx',
		},
	},
];

export const IMAGES = [
	{ diapo: 22, forme: 'Picture 21', sortie: 'presentation/icones/feuille.png' },
	{ diapo: 22, forme: 'Picture 16', sortie: 'presentation/icones/eclair.png' },
	{ diapo: 22, forme: 'Picture 26', sortie: 'presentation/icones/jauge.png' },
	{ diapo: 27, forme: 'Picture 20', sortie: 'presentation/icones/synchro.png' },
	{ diapo: 27, forme: 'Picture 30', sortie: 'presentation/icones/equipe.png' },
	{ diapo: 27, forme: 'Picture 35', sortie: 'presentation/icones/ecrans.png' },
	{ diapo: 22, forme: 'Logo Twake Mail', sortie: 'presentation/logos/mail.png' },
	{ diapo: 27, forme: 'Logo Twake Drive', sortie: 'presentation/logos/drive.png' },
	{ diapo: 53, forme: 'Logo Twake Ai', sortie: 'presentation/logos/twake-ai.png' },
	{ diapo: 16, forme: 'Picture 2', sortie: 'presentation/photos/workplace.png' },
	{ diapo: 22, forme: 'Picture 10', sortie: 'src/content/docs/fr/modules/mail/diapo-mobile.png' },
	{ diapo: 22, forme: 'Picture 11', sortie: 'src/content/docs/fr/modules/mail/diapo-web.png' },
	{ diapo: 22, forme: 'Picture 10', langue: 'en', sortie: 'src/content/docs/en/modules/mail/diapo-mobile.png' },
	{ diapo: 22, forme: 'Picture 11', langue: 'en', sortie: 'src/content/docs/en/modules/mail/diapo-web.png' },
	{ diapo: 27, forme: 'Picture 14', sortie: 'src/content/docs/fr/modules/drive/diapo-mobile.png' },
	{ diapo: 27, forme: 'Picture 15', sortie: 'src/content/docs/fr/modules/drive/diapo-web.png' },
];
