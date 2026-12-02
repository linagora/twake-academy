# Twake Academy — consignes pour Claude Code

Ce fichier est la mémoire du projet. Lis-le en entier avant toute action, puis lis `docs/SPEC.md` et `docs/DESIGN.md`.

## Le projet en une phrase

Un site de base de connaissance pour **Twake.ai** (suite collaborative souveraine éditée par LINAGORA ; les sources disent encore parfois « Twake Workplace », le site écrit toujours Twake.ai), alimenté uniquement par des fichiers Markdown/MDX dans Git, disponible en **français et anglais**, publié en **deux versions** à partir des mêmes sources :

- **publique** : seulement le contenu marqué public, sans authentification ;
- **interne** : tout le contenu, servie derrière le SSO de LINAGORA (Twake IAM, OIDC).

Chaque fonctionnalité du produit a une page avec une ou plusieurs **démos vidéo YouTube** (toutes publiques).

## Pile technique (décidée, ne pas changer sans demander)

- **Astro + Starlight** (framework de documentation d'Astro), dernières versions stables. Vérifie les versions et l'API actuelles dans la documentation officielle avant d'écrire du code : Astro 7 et Starlight ≥ 0.39 ont changé plusieurs API (sidebar autogénérée, loaders de collections).
- **Node.js ≥ 22.23.4** (minimum exigé par Astro 7) ou Node 24 LTS.
- **Recherche** : Pagefind (intégré à Starlight).
- **i18n** : routage natif Starlight, `fr` = langue par défaut (racine ou `/fr/`, au choix motivé), `en` en second ; contenu de repli avec bandeau quand une page n'est pas traduite.
- **Vidéos** : YouTube via `youtube-nocookie.com`, **chargées seulement au clic** (façade). Aucune requête vers Google avant le clic : pas de miniature YouTube distante, pas d'iframe au chargement. Les miniatures sont générées en CSS selon le design.
- **Polices auto-hébergées** (Inter, Inter Tight via `@fontsource` ou fichiers locaux). Aucun appel à Google Fonts : c'est un site souverain.
- **Aucun traceur, aucun CDN tiers** dans le site produit.
- Gestionnaire de paquets : npm.

## Règles non négociables

1. **Le contenu interne ne doit jamais apparaître dans le build public** : ni dans le HTML, ni dans l'index Pagefind, ni dans le JS, ni dans les assets copiés. C'est le critère d'acceptation n°1, couvert par un test automatique (voir SPEC § Tests de fuite).
2. **Le Markdown est la source unique.** Pas de CMS, pas de base de données. Un rédacteur doit pouvoir créer une page en copiant un fichier existant.
3. **Ne pas mettre de médias dans `public/`** (copié tel quel dans les deux builds). Les images vivent à côté de leur page ou dans `src/assets/`.
4. **Ne rien inventer** dans le contenu : chiffres, clients, fonctionnalités viennent de la présentation de référence extraite dans `docs/sources/presentation-twake-v7.{fr,en}.md`, des fichiers de `content-seed/`, d'un relevé dans l'application, ou du site officiel d'un composant (cité en lien). Quand une information manque, écrire `[À COMPLÉTER]`.
5. **Accessibilité** : contrastes AA, cibles tactiles ≥ 44 px, vrais `<button>`/`<a>`, `alt` sur les images, navigation clavier.
6. Respecter le design validé (`docs/DESIGN.md`, `design/screenshots/`, `design/reference/`). Le thème par défaut de Starlight doit disparaître visuellement.

## Arborescence cible (indicative)

```
src/
  content/docs/
    fr/  (index, modules/<module>/index.mdx, guides/…)
    en/
  components/   Videos.astro, VideoFacade.astro, Interne.astro, ModuleGrid.astro…
  overrides/    composants Starlight remplacés (Header, Hero, PageTitle…)
  styles/       tokens.css, theme.css
  assets/       logos, captures
scripts/        check-leaks.mjs, …
deploy/         Dockerfile, nginx.conf, docker-compose.interne.yml (oauth2-proxy)
.github/workflows/   vérifications des pull requests
.gitlab-ci.yml
```

## Commandes attendues dans package.json

- `npm run dev` : développement, version interne (tout visible, blocs internes signalés).
- `npm run dev:public` : développement, version publique.
- `npm run build:public` → `dist/public/`
- `npm run build:interne` → `dist/interne/`
- `npm run check:leaks` : construit le public et vérifie l'absence de contenu interne.
- `npm run check` : astro check + liens cassés + fuite.

La variable `KB_AUDIENCE` (`public` | `interne`, défaut `interne` en dev) pilote le filtrage.

## Façon de travailler

- Avance **par phases** (voir `PROMPT-DEMARRAGE.md`). À la fin de chaque phase : `npm run build:public && npm run build:interne` doivent passer, puis fais un commit Git clair (en français), et résume en 5 lignes ce qui est fait et ce qui reste.
- Si un choix d'architecture n'est pas couvert ici ou dans la SPEC, choisis l'option la plus simple et la plus standard Starlight, et note-la dans `docs/DECISIONS.md` (une ligne de contexte, la décision, la raison).
- Le serveur tourne sur un VPS : lance le dev avec `npm run dev -- --host 0.0.0.0` et rappelle à l'utilisateur la commande de tunnel SSH `ssh -L 4321:localhost:4321 <user>@<vps>` pour voir le site dans son navigateur.
- Ne pousse vers un dépôt distant que si l'utilisateur le demande.

## Travailler à plusieurs

Le guide des contributeurs est dans la version interne du site : `src/content/docs/fr/contribuer/` (workflow, charte des vidéos et des voix, configuration de l'agent).

- Une branche et une pull request par sujet, sur GitHub (`linagora/twake-academy`). GitHub relance `npm run check` et les tests du studio (`.github/workflows/verifications.yml`).
- Seul le mainteneur publie le site (`scripts/deploy-k8s.sh`) et pousse sur `main`. Seul le responsable éditorial publie les vidéos sur YouTube (chaîne @twakeai).
- Le studio pilote par défaut le compte de démo partagé (`twake-academy@linagora.com`) ; `STUDIO_COMPTE=michel` est réservé au studio du responsable éditorial.
- Une règle valable pour tous s'écrit dans le dépôt (ce fichier, les skills de `.claude/skills/`, le guide), jamais seulement dans la mémoire privée d'un agent.

## Sources disponibles dans ce dépôt

- `docs/SPEC.md` : spécification fonctionnelle complète, modèle de contenu, critères d'acceptation.
- `docs/DESIGN.md` : charte, tokens, composants, gabarits de pages.
- `design/screenshots/*.png` : rendus des maquettes validées (regarde-les).
- `design/reference/*.html` : HTML des maquettes (styles en ligne, à lire pour les valeurs exactes ; `Videos.html` et `Mobile-Menu.html` contiennent la logique de filtre et de bascule de langue en JS).
- `design/assets/` : logos Twake.ai et LINAGORA, captures produit.
- `docs/sources/presentation-twake-v7.{fr,en}.md` : texte de la présentation de référence V7, FR et EN, notes comprises (source des contenus), extrait par `presentation/outils/extraire-v7.mjs`.
- `content-seed/` : premières pages Markdown à intégrer.
