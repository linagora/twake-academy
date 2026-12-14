export const minimal = 'navigation:\n  lateral: []';
export const complet = `liens:
  guide-mail:
    page: modules/mail
navigation:
  lateral:
    - titre: { fr: Modules, en: Modules }
      elements:
        - titre: { fr: Mail, en: Mail }
          lien: guide-mail
          icone: info
        - titre: { fr: Lien masqué, en: Hidden link }
          lien: guide-mail
          actif: false`;
