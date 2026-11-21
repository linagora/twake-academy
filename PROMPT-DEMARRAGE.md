# Prompt de démarrage à coller dans Claude Code

Copiez tout le bloc ci-dessous dans Claude Code, lancé à la racine du dossier `twake-academy`.

---

```
Tu démarres le projet Twake Academy. Lis d'abord CLAUDE.md, docs/SPEC.md et docs/DESIGN.md, puis regarde les images de design/screenshots/.

Travaille en 6 phases. Après chaque phase : les deux builds doivent passer, fais un commit Git, puis donne-moi un résumé court et attends mon feu vert avant la phase suivante (sauf si je t'ai dit d'enchaîner).

Phase 1 — Socle
- git init, projet Astro + Starlight (dernières versions stables, vérifie leur documentation actuelle avant de coder).
- i18n fr (défaut) + en, polices auto-hébergées, KB_AUDIENCE et les scripts npm décrits dans CLAUDE.md.
- Filtrage par audience (frontmatter `audience`, défaut interne) + composant <Interne>.
- Page de test avec sentinelle et script check:leaks. Il doit passer.
- docs/DECISIONS.md avec tes choix.

Phase 2 — Thème
- Tokens CSS de docs/DESIGN.md, remplacement des composants Starlight nécessaires (en-tête, barre latérale, table des matières, pied de page) pour coller aux maquettes desktop et mobile.
- Bandeau et habillage de la version interne.

Phase 3 — Composants
- Données des modules (src/data/modules.ts), <Videos> avec façade YouTube (aucune requête avant clic), miniatures CSS, playlist, sous-titres selon la langue.
- Page d'accueil (FR et EN) et vidéothèque avec filtres.

Phase 4 — Contenu
- Intègre content-seed/ (ajoute les imports MDX nécessaires), crée les pages EN manquantes seulement pour Mail (les autres utilisent le repli avec bandeau).
- Vérifie que chaque fait vient de docs/sources/presentation-twake-v7.fr.md.

Phase 5 — Déploiement
- Dockerfile, nginx (CSP stricte), docker-compose avec oauth2-proxy pour l'interne, .gitlab-ci.yml.

Phase 6 — Vérifications et documentation
- npm run check complet, Lighthouse sur l'accueil (si possible en local), relecture accessibilité.
- CONTRIBUTING.md pour les rédacteurs non développeurs, README.md pour l'équipe technique.

Commence par la phase 1. Quand le serveur de dev tourne, rappelle-moi la commande de tunnel SSH pour l'ouvrir dans mon navigateur.
```
