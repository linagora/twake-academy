export const minimal = 'bouton_flottant:\n  actif: false';
export const complet = `liens:
  assistance:
    url: mailto:support@example.com
bouton_flottant:
  titre: { fr: Assistance, en: Support }
  lien: assistance
  icone: info
  position: bas-droite
  couleur_fond: '#102249'
  couleur_texte: '#ffffff'
  taille: normal
  forme: pilule
  mobile: true
  ordinateur: true
  nouvel_onglet: false`;
export const ordinateur = `liens:
  assistance:
    url: https://example.com/support
bouton_flottant:
  actif: true
  titre: { fr: Assistance, en: Support }
  lien: assistance
  icone: shield
  taille: grand
  forme: arrondi
  mobile: false
  ordinateur: true
  nouvel_onglet: true`;
