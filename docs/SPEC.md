# Spécification fonctionnelle — Twake Academy

## 1. Objectifs

- Permettre aux **collaborateurs LINAGORA** et aux **personnes externes** (prospects, clients, utilisateurs, administrateurs, DSI) de découvrir et comprendre Twake Workplace.
- Simplifier les démos : chaque grande fonction a ses vidéos, intégrées dans sa page.
- Rester simple à alimenter : des fichiers Markdown dans Git, relus par merge request.

## 2. Publics et versions

| Version | Audience | Accès | Contenu |
|---|---|---|---|
| Publique | Tout le monde | Libre | Pages et blocs `public` |
| Interne | Collaborateurs LINAGORA | SSO Twake IAM (OIDC) devant le serveur web | Tout (public + interne) |

Les deux versions sont deux **builds statiques** distincts des mêmes sources, pilotés par `KB_AUDIENCE`.

### 2.1 Niveaux de visibilité

- **Page entière** : frontmatter `audience: public | interne`. Valeur par défaut : `interne` (sécurité par défaut : une page oubliée ne fuit pas).
- **Bloc dans une page publique** : composant `<Interne>…</Interne>`. Rendu uniquement dans le build interne, avec l'habillage « Interne · non publié » (voir DESIGN). Dans le build public, le composant ne rend rien : son contenu ne doit pas exister dans le HTML produit.
- **Vidéos** : toutes publiques pour l'instant. Prévoir quand même le champ `audience` sur chaque vidéo (défaut `public`) pour l'avenir.
- **Évolution prévue** : un troisième niveau `partenaires` (troisième build). Concevoir le filtrage pour qu'ajouter un niveau soit un changement de configuration, pas une réécriture.

### 2.2 Navigation dans le build interne

- Bandeau permanent en haut : « Espace collaborateurs LINAGORA · connecté via Twake IAM ».
- Pages internes signalées par un cadenas dans la barre latérale.
- Bascule « Version publique / Version interne » sur chaque page publique : lien vers la même page sur le site public (URL de base configurable `PUBLIC_SITE_URL`).

## 3. Multilingue

- Langues : `fr` (par défaut), `en`. Prévoir l'ajout d'autres langues sans code.
- Même nom de fichier dans `fr/` et `en/` pour relier les traductions.
- Sélecteur FR/EN dans l'en-tête (desktop) et dans le menu (mobile) ; il mène à la page équivalente.
- Page non traduite : contenu de repli dans la langue par défaut + bandeau « Cette page n'est pas encore traduite » (fonction native Starlight, à habiller selon le design).
- Les chaînes d'interface (boutons, titres de sections de l'accueil, composants) sont traduites via le système i18n de Starlight (fichiers `src/content/i18n/fr.json`, `en.json`).
- Les titres de vidéos ont une version par langue (`titre: { fr, en }`) ; repli sur `fr`.

## 4. Vidéos

### 4.1 Modèle

Dans le frontmatter d'une page de module :

```yaml
playlist: PLxxxxxxxxxxxx          # optionnel : playlist YouTube du module
videos:                           # optionnel : vidéos mises en avant, dans l'ordre
  - youtube: abc123XYZ            # identifiant YouTube
    titre: { fr: "Déléguer sa boîte aux lettres", en: "Delegate your mailbox" }
    description: { fr: "…", en: "…" }   # optionnel
    audience: public              # défaut public
```

Prévoir le champ optionnel `peertube:` (identifiant) pour une migration future, sans l'implémenter.

### 4.2 Comportement

- Composant `<Videos />` dans la page du module : lecteur principal + liste (playlist) à droite (desktop) ou en carrousel horizontal (mobile), conforme aux maquettes `Module` et `Mobile-Mail`.
- **Façade** : avant le clic, une miniature générée en CSS (fond marine, couleur du module, titre en gros, bouton lecture) ; si la vidéo déclare `miniature` (image locale rangée à côté de la page, produite par le montage du studio), cette image la remplace, avec le bouton lecture par-dessus. Elle est servie par le site : aucune requête vers Google avant le clic. Au clic, injection de l'iframe `https://www.youtube-nocookie.com/embed/<id>?autoplay=1&rel=0&cc_load_policy=1&cc_lang_pref=<lang>&hl=<lang>`. Pour une playlist : `embed/videoseries?list=<id>`.
- Mention discrète sous le lecteur : « Le lecteur YouTube se charge au clic ».
- Lien « Ouvrir la playlist sur YouTube ».
- Fonctionne au clavier ; `aria-label` explicite sur le bouton lecture.
- Si aucune vidéo n'est renseignée, la section n'apparaît pas.
- Identifiant `A_COMPLETER` (valeur des contenus de départ, avant tournage) : la miniature s'affiche normalement mais le bouton lecture est remplacé par une pastille « Bientôt disponible », sans lien ni iframe. Même règle pour `playlist: A_COMPLETER` (le lien « Ouvrir la playlist » est masqué). En build public, émettre un avertissement listant les pages concernées.

### 4.3 Vidéothèque

Page `/videos/` (et `/en/videos/`) : toutes les vidéos de toutes les pages publiées dans le build courant, agrégées depuis la collection de contenu. Filtres par module (puces avec compteur), grille de cartes, lecteur principal en haut. Voir la maquette `Videos`. Le filtrage côté client doit rester léger (un petit script, pas de framework).

## 5. Modules (pages de fonctionnalités)

Dix modules, chacun avec sa couleur (voir DESIGN) : Space, Mail, Bureautique, Visio, Drive, Agenda, Chat, IA, Grist, Softphone. Des pages supplémentaires pourront suivre (Pass, Webinar, MCP, Administration…).

Gabarit d'une page de module (maquette `Module`) :
1. Fil d'Ariane
2. En-tête : icône du module, titre, accroche, étiquettes (client web, mobile…)
3. Démos vidéo (si présentes)
4. « L'essentiel » : 3 cartes
5. Aperçu : texte + capture
6. Encadré « Bon à savoir » (composant `<Aside>` Starlight habillé)
7. Pied de page : « Cette page vous a-t-elle aidé ? », date de mise à jour (depuis Git), lien « Modifier le Markdown » (`editLink` Starlight vers le dépôt GitLab, URL configurable)
8. Précédent / Suivant

Sous-pages d'un module (guides) : gabarit Starlight standard habillé.

Frontmatter d'une page de module :

```yaml
title: Twake Mail
description: La première messagerie universelle basée sur JMAP…
audience: public
module: mail                 # clé de module → couleur, icône
tagline: …                   # accroche sous le titre
tags: [Client web, Application mobile, Protocole JMAP]
playlist: …
videos: […]
```

## 6. Accueil

Page d'accueil personnalisée, maquette `Main` / `Main-EN` / `Mobile-Accueil` :
- En-tête : logo Twake AI + « Academy », navigation (Fonctionnalités, Vidéos, Guides, Administration, Nouveautés), sélecteur FR/EN, bouton « Espace collaborateurs » (lien vers le site interne, URL configurable `INTERNAL_SITE_URL`).
- Héros marine : surtitre, titre, accroche, grande recherche (ouvre la recherche Pagefind), recherches fréquentes (liste configurable).
- Capture Twake Space dans un cadre de navigateur, à cheval sur le héros.
- Grille des 10 modules (générée depuis la collection : `module`, `title`, `description`).
- Démos vidéo : une vidéo en avant + 4 suivantes (configurable).
- Parcours : Utilisateurs / Administrateurs / DSI (liens configurables).
- Pied de page LINAGORA.

## 7. Recherche

- Pagefind, index séparé par build (garanti par le build séparé).
- Raccourci Ctrl/Cmd + K.
- Résultats limités à la langue courante.

## 8. Mobile

Toutes les pages sont utilisables à 390 px de large (maquettes `Mobile-*`) :
- menu plein écran avec sélecteur de langue, navigation, puces de modules et bouton « Espace collaborateurs » ;
- table des matières repliable ;
- grilles qui passent à 2 puis 1 colonne ; carrousels horizontaux pour les vidéos et les suggestions.

## 9. Déploiement (phase 5)

- `deploy/Dockerfile` : build multi-étapes, image nginx servant `dist/<audience>/`, argument de build `KB_AUDIENCE`.
- `deploy/docker-compose.interne.yml` : nginx + **oauth2-proxy** configuré en OIDC générique (variables `OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `COOKIE_SECRET`, domaine e-mail autorisé). Twake IAM (LemonLDAP::NG) fournira l'émetteur OIDC.
- En-têtes de sécurité nginx (CSP stricte autorisant seulement `youtube-nocookie.com` en `frame-src`), `X-Robots-Tag: noindex` sur l'interne.
- `.gitlab-ci.yml` : jobs `check`, `build:public`, `build:interne`, artefacts séparés ; le job public échoue si `check:leaks` échoue.

## 10. Tests de fuite (critère d'acceptation n°1)

Créer une page de test `fr/_tests/fuite.mdx` (`audience: interne`) et un bloc `<Interne>` dans une page publique, contenant chacun une chaîne sentinelle unique (ex. `SENTINELLE-INTERNE-7f3a`). `npm run check:leaks` :
1. construit le build public ;
2. cherche la sentinelle dans **tout** `dist/public/` (HTML, JS, JSON, index Pagefind, sitemap) ;
3. vérifie qu'aucune URL de page interne n'apparaît dans le sitemap ni la navigation ;
4. échoue (code ≠ 0) si quelque chose est trouvé.

Les pages de test sont exclues de la navigation et du sitemap du build interne aussi.

## 11. Critères d'acceptation globaux

- [ ] `build:public` et `build:interne` passent sans erreur ni avertissement bloquant.
- [ ] `check:leaks` passe.
- [ ] L'accueil, une page de module, la vidéothèque et la version interne ressemblent aux captures de `design/screenshots/` (desktop et mobile).
- [ ] FR et EN fonctionnent, avec repli et bandeau pour une page non traduite.
- [ ] Aucune requête réseau vers un domaine tiers au chargement d'une page (vérifiable dans l'onglet Réseau) ; YouTube seulement après clic.
- [ ] Lighthouse : accessibilité ≥ 95, performance ≥ 90 sur l'accueil.
- [ ] `CONTRIBUTING.md` explique en français, pour un non-développeur : créer une page, la rendre publique, ajouter une vidéo, ajouter un bloc interne, traduire, prévisualiser.
