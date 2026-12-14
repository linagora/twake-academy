const lien = `liens:
  guide:
    page: modules/mail
`;
const bloc = (type, extra = '') => `page_accueil:
  blocs:
    - id: exemple
      type: ${type}
      titre: { fr: Vos ressources, en: Your resources }
${extra}`;
const image = `        fichier: media/guide.svg
        texte_alternatif: { fr: Illustration du guide, en: Guide illustration }
`;
const elements = `      elements:
        - titre: { fr: Consulter Mail, en: View Mail }
          description: { fr: Retrouvez le guide., en: Find the guide. }
          lien: guide
          libelle_lien: { fr: Ouvrir le guide, en: Open the guide }
`;

export const topics = {
	cartes: {
		title: 'Cartes et grilles',
		variants: [
			{
				type: 'cartes-editoriales',
				label: 'Cartes éditoriales',
				minimal: bloc('cartes-editoriales'),
				complet:
					lien +
					bloc(
						'cartes-editoriales',
						`      colonnes: 2\n${elements}        - titre: { fr: Ressources, en: Resources }\n          mise_en_avant: true\n`,
					),
			},
			{
				type: 'cartes-icones',
				label: 'Cartes avec icônes',
				minimal: bloc('cartes-icones'),
				complet:
					lien +
					bloc(
						'cartes-icones',
						`      elements:\n        - titre: { fr: Guide Mail, en: Mail guide }\n          icone: info\n          lien: guide\n`,
					),
			},
			{
				type: 'cartes-images',
				label: 'Cartes avec images',
				minimal: bloc('cartes-images'),
				complet:
					lien +
					bloc(
						'cartes-images',
						`      elements:\n        - titre: { fr: Guide Mail, en: Mail guide }\n          lien: guide\n          image:\n${image
							.split('\n')
							.map((line) => (line ? '    ' + line : line))
							.join('\n')}`,
					),
			},
		],
	},
	'deux-colonnes': {
		title: 'Deux colonnes',
		variants: [
			{
				type: 'deux-colonnes',
				label: 'Bloc deux colonnes avec panneau',
				minimal: bloc('deux-colonnes'),
				complet:
					lien +
					bloc(
						'deux-colonnes',
						`      description: { fr: Retrouvez les ressources utiles., en: Find useful resources. }\n      couleur_fond: '#0a204a'\n      couleur_titre: '#ffffff'\n      couleur_texte: '#dce6f6'\n      couleur_liens: '#ffffff'\n${elements}`,
					),
			},
		],
	},
	'texte-image': {
		title: 'Texte et image',
		variants: [
			{
				type: 'texte-image',
				label: 'Bloc texte et image',
				minimal: bloc('texte-image', `      image:\n${image}`),
				complet:
					lien +
					bloc(
						'texte-image',
						`      description: { fr: Consultez les ressources., en: Browse resources. }\n      image:\n${image}        position: gauche\n${elements}`,
					),
			},
		],
	},
	etapes: {
		title: 'Étapes',
		variants: [
			{
				type: 'etapes',
				label: 'Bloc étapes',
				minimal: bloc('etapes'),
				complet:
					lien +
					bloc(
						'etapes',
						`      colonnes: 2\n${elements}        - titre: { fr: Découvrir les outils, en: Discover the tools }\n`,
					),
			},
		],
	},
	multimedia: {
		title: 'Multimédia',
		variants: [
			{
				type: 'multimedia',
				label: 'Bloc multimédia',
				minimal: bloc('multimedia', '      videos: []\n'),
				complet:
					`liens:\n  videos: { page: videos }\n` +
					bloc('multimedia', `      videos: ['modules#0', 'modules/mail#0']\n      lien_bibliotheque: videos\n`),
			},
		],
	},
	bandeaux: {
		title: 'Bandeaux',
		variants: [
			{
				type: 'bandeau',
				label: 'Bandeau d’appel à l’action',
				minimal: bloc('bandeau'),
				complet: lien + bloc('bandeau', elements),
			},
		],
	},
};
