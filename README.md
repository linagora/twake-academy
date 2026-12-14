# Twake Academy

Base de connaissance de **Twake.ai** (LINAGORA) : un site statique Astro + Starlight, alimenté uniquement par des fichiers Markdown/MDX, en français et en anglais, publié en deux versions à partir des mêmes sources.

| Version | Contenu | Accès |
|---|---|---|
| Publique | Pages et blocs `public` | Libre |
| Interne | Tout (public + interne) | SSO Twake IAM (OIDC) via oauth2-proxy |

Rédacteurs : voir [CONTRIBUTING.md](CONTRIBUTING.md). Ce document s'adresse à l'équipe technique.

## Démarrage

Prérequis : Node.js ≥ 22.23.4 (24 LTS conseillé), npm, git.

```bash
npm install
npm run dev            # version interne, http://localhost:4321
npm run dev:public     # version publique
```

| Commande | Rôle |
|---|---|
| `npm run dev` / `dev:public` | Serveur de développement (interne / public) |
| `npm run build:public` | Build public dans `dist/public/` |
| `npm run build:interne` | Build interne dans `dist/interne/` |
| `npm run check:leaks` | Build public + test de fuite (échoue si du contenu interne sort) |
| `npm run check:links` | Liens internes cassés dans les deux builds |
| `npm run check:images` | Aucune métadonnée (EXIF, position…) dans les images publiées |
| `npm test` | Tests unitaires (`node:test`) du site et des scripts |
| `npm run presentation -- --langue fr\|en [--parties a,b]` | Présentation Twake.ai générée depuis les pages (`dist/presentation/`) |
| `npm run check` | Tests + images + `astro check` + fuite + build interne + liens |

`KB_AUDIENCE` (`public` ou `interne`, défaut `interne`) choisit le build ; `astro.config.mjs` en déduit `outDir` et un cache de contenu séparé.

## Pile

- **Astro 7** et **Starlight 0.43**, versions épinglées. Le moteur Markdown par défaut d'Astro 7 est Sätteri : les plugins Markdown du projet utilisent son API (`mdastPlugins`), pas remark.
- **Pagefind** pour la recherche, avec un index par build et par langue.
- **Polices auto-hébergées** (`@fontsource/inter`, `@fontsource/inter-tight`). Aucun CDN, aucun traceur.
- **Vidéos YouTube** via `youtube-nocookie.com`, chargées seulement au clic.

## Organisation

```
astro.config.mjs           build courant, i18n, composants remplacés, plugins
src/
  config/
    audiences.mjs          niveaux de visibilité et builds (source unique)
    locales.mjs            langues
    site.ts                navigation, liens externes, URL des deux versions
    home.ts                réglages de l'accueil
  content.config.ts        schéma du frontmatter (audience, module, videos…)
  content/docs/<langue>/   pages (Markdown/MDX)
  content/i18n/<langue>.json  libellés d'interface (clés kb.*)
  data/modules.ts          modules : noms, couleurs, icônes, ordre
  plugins/
    audience-loader.mjs    filtre des pages par audience
    audience-blocks.mjs    retrait des blocs <Interne> (plugin Sätteri)
    video-placeholders.mjs avertissement « vidéos à tourner »
  route-data.ts            middleware Starlight : menu des modules, pagination, entrée « Démos vidéo »
  overrides/               composants Starlight remplacés (Header, PageFrame, Sidebar, PageTitle…)
  components/              Videos, VideoThumb, VideoLibrary, Interne, Essentiel, ModuleGrid, home/Home…
  lib/                     pages, navigation, vidéos, barre latérale
  scripts/                 scripts navigateur (lecteur vidéo, recherche)
  styles/                  tokens.css (charte), theme.css (habillage)
scripts/                   check-leaks.mjs, check-links.mjs, check-images.mjs, csp.mjs, deploy-k8s.sh
studio/                    chaîne de production des captures et vidéos des pages action (hors builds, voir studio/README.md)
deploy/                    Dockerfile, nginx/, k8s/ (production), docker-compose.{public,interne}.yml
docs/                      SPEC, DESIGN, DECISIONS, sources, kit de démarrage
content-seed/              contenus d'origine du kit (référence, non publiés)
design/                    maquettes validées (référence, non publiées)
```

## Séparation public / interne

C'est le critère d'acceptation n° 1. Le contenu interne est arrêté à trois niveaux, puis vérifié.

1. **Pages** : `audienceDocsLoader` enveloppe le loader de Starlight et n'accepte que les pages visibles dans le build. Une page écartée n'a ni route, ni entrée de menu, ni index de recherche, ni sitemap, ni module compilé. Sans `audience`, une page est interne.
2. **Blocs** : le plugin Sätteri `audienceBlocksPlugin` retire les éléments `<Interne>` de l'arbre MDX avant compilation, si bien que leurs titres n'atteignent pas la table des matières. Le build échoue si `<Interne>` est utilisé dans un `.md` ou importé sous un autre nom. Le composant `Interne.astro` revérifie l'audience.
3. **Navigation** : un lien d'en-tête, de menu ou de pied de page n'apparaît que si sa page existe dans le build.
4. **Vérification** : `scripts/check-leaks.mjs` parcourt tout `dist/public/`, index Pagefind décompressé compris. Il cherche la sentinelle `SENTINELLE-INTERNE-7f3a` des pages de `src/content/docs/fr/_tests/`, les URL des pages internes dans toutes les langues, les pages construites, et chaque phrase des blocs `<Interne>` des pages publiques. Il échoue aussi si la sentinelle manque dans les sources.

**Ajouter un niveau** (par exemple `partenaires`) se fait dans `src/config/audiences.mjs` (audiences, builds, composant de bloc), avec un script `build:partenaires` et une image.

## Multilingue

`fr` est la langue par défaut sous `/fr/`, `en` sous `/en/` ; `/` redirige vers `/fr/`. Une traduction porte le même nom de fichier sous `en/`. Sans traduction, Starlight affiche la page française avec un bandeau.

Pour **ajouter une langue** : une entrée dans `src/config/locales.mjs`, un dossier `src/content/docs/<code>/` et un fichier `src/content/i18n/<code>.json`.

## Vidéos

Le frontmatter `videos` (`youtube`, `titre {fr,en}`, `description`, `audience`, `peertube` réservé) et `playlist` alimentent `<Videos />`, l'accueil et la vidéothèque (`/<langue>/videos/`).

- **Miniatures** : elles sont dessinées en CSS (`VideoThumb.astro`). Aucune requête vers Google avant le clic.
- **Lecteur** : l'élément `<kb-video-player>` (`src/scripts/video-player.ts`) crée l'iframe au clic, avec `cc_lang_pref` et `hl` selon la langue.
- **Vidéos à venir** : `A_COMPLETER` affiche « Bientôt disponible », et le build public liste les pages concernées.

## Déploiement

Une image par version :

```bash
docker build -f deploy/Dockerfile --build-arg KB_AUDIENCE=public \
  --build-arg PUBLIC_SITE_URL=https://academy.example.org -t twake-academy:public .
```

- **Image** : construction Node 24, puis `nginxinc/nginx-unprivileged` (utilisateur 101, système de fichiers en lecture seule possible). L'image publique ne se construit pas si `check:leaks` échoue.
- **CSP** : `scripts/csp.mjs` calcule au build les empreintes des scripts en ligne. Elle contient `script-src 'self'` plus ces empreintes et `'wasm-unsafe-eval'` (Pagefind), et `frame-src https://www.youtube-nocookie.com` seul. Elle garde `style-src 'unsafe-inline'` pour les attributs `style`.
- **En-têtes** : `deploy/nginx/security-headers.conf`, avec `X-Robots-Tag: noindex` sur l'image interne. HSTS et TLS relèvent du reverse proxy placé devant (sur Kubernetes, nginx pose HSTS : `deploy/k8s/hsts.conf`).
- **Version publique** : `deploy/docker-compose.public.yml`.
- **Version interne** : `deploy/docker-compose.interne.yml`, avec oauth2-proxy (OIDC générique, PKCE) devant nginx. Le site tourne sur un réseau Docker interne, joignable uniquement par le proxy. Partez de `deploy/interne.env.example`. Chez Twake IAM, déclarez un client OIDC avec l'URL de retour `<INTERNAL_SITE_URL>/oauth2/callback`.

| Variable | Rôle |
|---|---|
| `PUBLIC_SITE_URL`, `INTERNAL_SITE_URL` | URL des deux versions (sitemap, bascules, bouton « Espace collaborateurs ») |
| `EDIT_LINK_BASE_URL` | Lien « Modifier le Markdown » (masqué si absent) |
| `OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | Client OIDC (Twake IAM) |
| `ALLOWED_EMAIL_DOMAIN`, `COOKIE_SECRET`, `TRUSTED_PROXY_IPS` | oauth2-proxy |

**Intégration continue** : sur GitHub, `.github/workflows/verifications.yml` lance `npm run check` et les tests du studio sur chaque pull request et sur `main` ; rien n'y est publié (mise en ligne : `scripts/deploy-k8s.sh`). `.gitlab-ci.yml`, plus ancien, fait les mêmes vérifications et garde les deux builds en artefacts.

**Production** : version publique sur https://twake-academy.twake.app, version interne sur https://twake-academy-interne.twake.app (oauth2-proxy, Twake IAM `sso.linagora.com`). Elles tournent sur le cluster Kubernetes Scaleway, namespace `twake-academy` (manifestes `deploy/k8s/`). `scripts/deploy-k8s.sh` construit les deux images du commit courant, les pousse dans Harbor (`harbor.linagora.com/twake-academy-demos`), puis applique les manifestes. Les secrets (robots Harbor, client OIDC, clé du cookie) sont dans OpenBao (`obao.linagora.com`, namespace `twakeacademy/demos`) ; le cluster les lit par External Secrets.

## Qualité

- **Lighthouse** (accueil, image de production, CSP active) :
  - desktop : performance 100, accessibilité 100, bonnes pratiques 100, SEO 100 ;
  - mobile : performance 99, les trois autres à 100.
- **Accessibilité** : 100 sur l'accueil, la page Fonctionnalités, Mail, Visio en anglais (repli), la vidéothèque, la 404 et deux pages internes, en desktop et mobile.
- **Navigation au clavier** vérifiée : lien d'évitement, ordre de tabulation, focus du menu mobile (ouverture et fermeture par Échap), focus sur le lecteur après lecture.

## À compléter

- **URL** : vraies adresses des deux sites, URL d'édition GitLab, liens « Demander une démo », « Code source » et contact (`src/config/site.ts`).
- **Vidéos** : identifiants YouTube et playlists (`A_COMPLETER` dans les pages de module).
- **Contenus** : traductions anglaises au-delà de Mail ; pages Guides, Administration, Nouveautés, Avant-vente, Projets ; guide de migration (parcours DSI de l'accueil).
- **Arbitrages LINAGORA** : voir `docs/DECISIONS.md`, phase 4 (noms des fonctions IA, statut de MCP, nom Softphone ou Twake Phone).

Les choix d'architecture et leurs raisons sont consignés dans [docs/DECISIONS.md](docs/DECISIONS.md).

## Espaces clients (prototype)

Un espace par dossier `clients/<id>/` (voir `docs/superpowers/specs/2026-11-21-espaces-clients-design.md`) :

Le fichier `client.yml` définit notamment le nom, le groupe et les modules. Les réglages facultatifs permettent de personnaliser l’accueil, la navigation, le pied de page et l’assistance. Les pages propres à « Mon espace » restent des fichiers Markdown ou MDX sous `clients/<id>/docs/`. Les images et destinations propres au client doivent être fournies avec sa configuration.

Le catalogue Templates est accessible uniquement en développement local à l’adresse `/<id>/templates/` lorsque le serveur est lancé avec `KB_CLIENT=<id>`. Il présente les composants et propose des extraits YAML à intégrer dans le fichier client. La documentation détaillée se trouve dans [docs/personnalisation-clients.md](docs/personnalisation-clients.md). Après le retrait d’un module, vérifiez les liens configurés ainsi que les mentions restantes dans les pages et la FAQ.

- `npm run build:clients` construit chaque espace dans `dist/clients/<id>/` et la configuration nginx dans `dist/clients-config/` ;
- `KB_CLIENT=<id> npm run dev` prévisualise un espace ;
- après `npm run build:clients`, `docker compose -f deploy/docker-compose.clients-demo.yml up -d` lance la démonstration (simulateur de SSO sur `http://127.0.0.1:4330/`), `docker compose -f deploy/docker-compose.clients-demo.yml down` l'arrête ; sur le VPS, tunnel SSH `ssh -L 4330:localhost:4330 <user>@<vps>` ;
- `npm run check:acces-clients` vérifie les accès (Docker ; `KB_DOCKER="sudo docker"` si Docker demande sudo) ;
- le simulateur écoute sur 127.0.0.1 (variable KB_HOST, 0.0.0.0 dans le conteneur) ; jamais en production.

En production, les groupes sont émis par Twake IAM à partir de sa propre correspondance, une ligne d'en-tête `X-Forwarded-Groups` par groupe (nginx les joint).

Les personnes invitées d'un espace se listent dans `clients/<id>/invites.local.yml`, jamais versionné.

En production, les espaces sont servis par l'image interne sous `https://twake-academy-interne.twake.app/<id>/`. « Se connecter » (site public) mène à la page de connexion : collaborateur LINAGORA par le SSO, client par adresse e-mail et mot de passe.

- `scripts/deploy-k8s.sh comptes` crée les comptes des personnes invitées (mots de passe dans `clients/<id>/mots-de-passe.local.txt`, à transmettre, jamais versionné) ; `--reinitialiser <id>` en régénère ; `--retirer` confirme le retrait des personnes absentes des fichiers d'invités (refusé sinon, comme le lancement sans le fichier d'invités d'un client qui a déjà des comptes) ; à lancer avant le premier `scripts/deploy-k8s.sh` ;
- ne transmettez les mots de passe qu'après un `scripts/deploy-k8s.sh` réussi (la garde nginx de la version interne est alors en place) ; ne ramenez jamais `twake-academy-interne` à une version antérieure à la garde tant qu'oauth2-proxy affiche le formulaire client ;
- `KB_DOCKER='sudo docker' npm run check:acces-clients` vérifie les accès sur l'image interne, derrière le simulateur de SSO ; à lancer depuis une copie normale du dépôt (la construction de l'image échoue dans un worktree Git, où `.git` est un fichier).
