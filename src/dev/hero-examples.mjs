export const panneau = `hero:
  disposition: panneau
  titre: { fr: Bienvenue, en: Welcome }
  panneau:
    titre: { fr: Informations utiles, en: Useful information }
    elements:
      - titre: { fr: Consultez les guides, en: Browse the guides }`;
export const modules = `hero:
  disposition: modules
  titre: { fr: Vos outils, en: Your tools }
  modules: [mail, drive]
  colonnes_modules: 2`;
export const illustration = `hero:
  disposition: illustration
  titre: { fr: Bienvenue, en: Welcome }
  image:
    fichier: media/guide.svg
    texte_alternatif: { fr: Illustration du guide, en: Guide illustration }
    position: droite`;
export const centre = `hero:
  disposition: centre
  titre: { fr: Votre espace documentaire, en: Your documentation workspace }
  description: { fr: Retrouvez vos guides., en: Find your guides. }
  recherche: true`;
export const complet = `liens:
  guide-mail:
    page: modules/mail
hero:
  disposition: panneau
  badge: { fr: Documentation, en: Documentation }
  titre: { fr: Bienvenue, en: Welcome }
  sous_titre: { fr: Votre espace, en: Your workspace }
  description: { fr: Retrouvez vos guides., en: Find your guides. }
  couleur_fond: '#102249'
  couleur_titre: '#ffffff'
  couleur_texte: '#dce6f6'
  recherche: true
  recherches_frequentes:
    - { fr: Partager un document, en: Share a document }
  boutons:
    - titre: { fr: Guide Mail, en: Mail guide }
      lien: guide-mail
  panneau:
    titre: { fr: Informations utiles, en: Useful information }
    position: droite
    elements:
      - titre: { fr: Consulter Mail, en: View Mail }
        lien: guide-mail`;
