# Espaces clients authentifiés — conception (prototype)

Date : 2026-11-21. Demande de Michel : en plus de la version publique et de la version interne LINAGORA, offrir aux clients une zone authentifiée où chacun retrouve sa base de connaissance Twake.ai personnalisée : seulement les modules auxquels il a accès, et pour certains du contenu qui lui est propre. Phase exploratoire, sur la branche `exploration-espaces-clients`.

## Décisions de Michel (2026-11-21)

| Sujet | Décision |
|---|---|
| Contenu propre à un client | Oui : pages et passages réservés, jamais visibles d'un autre client ni du public |
| Identité | Comme pour LINAGORA : Twake IAM se branche sur le SSO du client ou vérifie dans un annuaire externe ; Academy ne parle qu'à Twake IAM |
| Livrable de la phase | Prototype démontrable : deux espaces, connexion simulée en local, builds par client, test de fuite |
| Personnalisations | Pages réservées, blocs réservés dans les pages communes, habillage (nom, logo, message d'accueil), adresses de l'instance du client |
| Approche | Un build statique par client, servi sur un domaine commun avec un chemin par client (`/<id>/`) |
| Espaces du prototype | **Docaposte** (tous les modules) et **Mauritius Telecom** (Mail, Chat, IA), partenaires réels |
| Personnes invitées | Docaposte : quatre personnes (dont une de Softeam, partenaire). Mauritius Telecom : une personne. Simulées dans le prototype (pas d'accès réel) ; leurs noms et adresses restent hors de Git (`invites.local.yml`) |

## Principe

Le site reste statique et le Markdown dans Git reste la source unique. Le mécanisme d'audience existant (`src/config/audiences.mjs`, chargeur de pages, retrait des blocs, test de fuite) gagne une audience par client, `client:<id>`. Le build d'un client publie `public` et `client:<id>`, limité aux modules qu'il a souscrits. Comme pour l'interne, l'isolation repose sur l'absence : ce qui n'est pas destiné au client n'existe pas dans son build (HTML, JS, index Pagefind, sitemap, images).

Approche écartée : un build unique filtré dans le navigateur (le contenu des autres clients serait dans les fichiers téléchargés et dans l'index de recherche). Approche non retenue : rendu serveur Astro (serveur applicatif en production, index de recherche par client à construire, isolation reposant sur du code exécuté à chaque requête).

## 1. Le contenu d'un client

### Dossier `clients/<id>/`

À la racine du dépôt, un dossier par client ; `<id>` (minuscules, chiffres, tirets) est aussi le préfixe d'URL. Créer un client = copier un dossier.

```
clients/mauritius-telecom/
  client.yml
  logo.svg                 # facultatif ; .svg ou .png ; jamais dans public/
  invites.local.yml        # personnes invitées ; ignoré par Git (voir « Personnes invitées »)
  docs/
    fr/index.mdx           # page d'entrée de « Mon espace » (facultative)
    en/index.mdx
```

`client.yml`, validé au build (schéma strict : un champ inconnu fait échouer le build, comme `presentation/plan.yml`) :

```yaml
nom: { fr: Mauritius Telecom, en: Mauritius Telecom }
groupe: mauritius-telecom     # valeur attendue dans l'attribut de groupes transmis par Twake IAM
modules: [mail, chat, ia]     # clés de src/data/modules.ts, ou « tous » (y compris les modules ajoutés plus tard)
logo: logo.svg                # facultatif ; fichier présent dans le dossier
instance:                     # facultatif ; une adresse https par clé de module souscrit
  mail: https://…
accueil:                      # facultatif ; message sous le titre de l'accueil
  fr: Bienvenue dans l'espace Mauritius Telecom.
  en: Welcome to the Mauritius Telecom space.
```

### Personnes invitées

`clients/<id>/invites.local.yml` (motif `clients/*/invites.local.yml` dans `.gitignore`) liste les personnes invitées : `- { nom: …, email: … }`. Aucun build Astro ne le lit : seul le simulateur de SSO s'en sert, pour proposer de se connecter en tant que chacune d'elles. Sans ce fichier (autre poste, intégration continue), le simulateur propose une personne générique par client, et la démonstration comme les contrôles fonctionnent quand même. En production, la liste deviendra un secret ou des comptes dans Twake IAM, jamais un fichier versionné.

Erreurs bloquantes, avec un message en français qui nomme le fichier et le champ : champ inconnu, `<id>` invalide, module inconnu, adresse d'instance pour un module non souscrit ou non `https`, groupe manquant ou partagé par deux clients, logo déclaré mais absent.

Seul le dossier du client courant est lisible par son build : la configuration est lue par `src/config/clients.mjs` pour le seul `KB_CLIENT`, et un alias Vite `@client` pointe vers `clients/<KB_CLIENT>/` (logo). Aucun `import.meta.glob` sur `clients/`. Les builds public et interne ne lisent aucun fichier de `clients/` : seule la liste des noms de dossiers leur sert, pour valider l'`id` des blocs `<Client>`.

### Pages réservées

Les fichiers de `clients/<id>/docs/<langue>/` sont chargés, dans le seul build du client, avec l'identifiant `<langue>/mon-espace/<chemin>` (URL `/<id>/<langue>/mon-espace/<chemin>/`). Leur audience est `client:<id>` d'office ; un champ `audience:` dans leur frontmatter fait échouer le build (il serait trompeur). Le repli de langue de Starlight s'applique : une page sans traduction anglaise s'affiche en français avec le bandeau. Les pages réservées n'apparaissent pas dans le menu latéral (généré depuis src/content/docs) : la page `mon-espace/index` sert d'entrée et lie les autres.

### Blocs réservés dans les pages communes

`<Client id="docaposte">…</Client>` dans une page `.mdx` commune, sur le modèle de `<Interne>` : le plugin `src/plugins/audience-blocks.mjs` retire le bloc avant compilation dans tous les builds sauf `client:docaposte` (public et interne compris). Mêmes garde-fous que `<Interne>` : le build échoue si le bloc est importé sous un autre nom, écrit dans un `.md`, ou porte un `id` qui n'est pas un dossier de `clients/`. Dans le build du client, le bloc est rendu sans habillage (c'est son contenu).

### Filtrage par module

Dans un build client, une page rattachée à un module non souscrit est écartée de la collection : page du module (`module: <clé>`) et pages d'action sous `modules/<clé>/` (règle de `src/lib/module-pages.mjs`). Ses vidéos disparaissent avec elle. Les pages sans module (guides, administration, technologie, vidéothèque) restent. Les liens produits par les composants (menu, grille, précédent et suivant) tolèrent déjà une page absente.

### Liens écrits dans les pages

Des pages contiennent des liens Markdown écrits à la main vers d'autres pages (`[Drive](/fr/modules/drive/)`). Un plugin Sätteri (`src/plugins/internal-links.mjs`, à côté du plugin de blocs) les traite à la compilation : dans un build client, un lien `/<langue>/…` reçoit le préfixe `/<id>` ; s'il vise une page absente du build (module non souscrit, page interne), il devient du texte simple. Les builds public et interne ne changent pas. La liste des pages du build est calculée depuis les sources avec les mêmes règles que le chargeur (audience, modules, repli de langue). `check:links` vérifie qu'aucun lien ne casse et qu'aucun ne sort du préfixe du client.

### Adresses de l'instance

Sur une page module, un bouton « Ouvrir Twake Mail » (libellé : nom du produit de `src/data/modules.ts`) mène à `instance.<clé>` quand elle est renseignée. Absent sinon, et toujours absent des builds public et interne.

### Habillage

- En-tête : logo Twake AI + « Academy », puis le logo du client (ou son nom à défaut) à la place de la pastille « Collaborateurs ».
- Bandeau : « Espace Docaposte · connecté via Twake IAM. » (composant `InternalBanner` décliné).
- Accueil : `accueil.<langue>` sous le titre ; couleurs Twake inchangées.

### Version interne

Inchangée : public + interne, sans aucun contenu client. Les collaborateurs LINAGORA consultent un espace client en s'y rendant (section 3).

## 2. Builds et adresses

### Commandes

| Commande | Effet |
|---|---|
| `npm run build:clients` | construit chaque dossier de `clients/` dans `dist/clients/<id>/`, puis génère la configuration nginx et les pages communes (section 3) |
| `npm run build:clients -- docaposte` | un seul client |
| `KB_CLIENT=docaposte npm run dev` | aperçu de l’espace Docaposte en développement |

`build:public`, `build:interne`, `dev`, `dev:public` ne changent pas.

### Audience

`currentBuild()` renvoie `client:<id>` quand `KB_CLIENT` est défini (et échoue si le dossier n'existe pas ou si `KB_AUDIENCE` est aussi défini). `BUILDS['client:<id>'] = ['public', 'client:<id>']`, calculé pour le client courant. Le chargeur de pages, le plugin de blocs, les vidéos et `check-leaks` continuent de passer par `isVisible()`. Le filtrage par module s'ajoute dans le chargeur, pour les seuls builds client.

### Adresses

- `site` = `CLIENTS_SITE_URL` (défaut `https://academy-clients.twake.example`), `base` = `/<id>`, `outDir` = `dist/clients/<id>`, cache `node_modules/.astro-client-<id>`.
- Les fonctions qui construisent les liens (`pageUrl`, `splitPathname`, navigation, déconnexion) tiennent compte de `import.meta.env.BASE_URL`. Starlight et Pagefind gèrent déjà `base`. Les builds public et interne gardent `/` : leurs URL ne bougent pas.

### Écrans d'un espace client

- Navigation : les rubriques publiques présentes dans le build, plus « Mon espace » si `mon-espace/index` existe. Les rubriques internes (Avant-vente, Projets) sont absentes, leurs pages n'étant pas dans le build.
- Avatar et « Se déconnecter » (lien vers le site public) comme dans l'interne ; recherche avec le libellé du public ; pas de bascule « Version publique / Version interne ».
- Accueil : grille limitée aux modules souscrits, intitulé « Vos modules » / « Your modules » au lieu de « Dix modules, un seul espace » ; les recherches fréquentes gagnent un champ facultatif `module` dans `src/config/home.ts` et celles d'un module non souscrit sont masquées ; vidéos mises en avant prises parmi les modules souscrits.
- Indexation : jamais (`robots.txt` qui interdit tout, à la racine, servi par oauth2-proxy en production ; `X-Robots-Tag: noindex` côté nginx).

## 3. Connexion et contrôle d'accès

### Cible de production (décrite, non déployée pendant le prototype)

Même topologie que l'interne : oauth2-proxy (OIDC Twake IAM, client OIDC dédié) devant nginx ; nginx joignable par oauth2-proxy seulement (NetworkPolicy), ce qui rend fiables les en-têtes qu'il reçoit. oauth2-proxy transmet l'adresse et les groupes (`X-Forwarded-Email`, `X-Forwarded-Preferred-Username`, `X-Forwarded-Groups`, une ligne d'en-tête par groupe, que nginx joint avec « , » ; la règle accepte aussi une seule ligne séparée par des virgules), lus dans l'attribut de groupes de Twake IAM. Pas de restriction par domaine d'e-mail : l'accès se décide par groupe.

nginx sert `dist/clients/<id>/` sous `/<id>/` si les groupes reçus contiennent `groupe` du client ou le groupe LINAGORA. Sinon : 403 avec une page « Vous n'avez pas accès à cet espace » (lien vers le site public, aucun nom de client). Scripts, images et index Pagefind de chaque client vivent sous son préfixe : la même règle les couvre.

`npm run build:clients` génère, à partir des `client.yml` :

- `dist/clients-config/conf.d/` (hors de la racine servie) : `default.conf` (copie de `deploy/nginx/clients.conf`) et `acces-maps.conf`, avec une `map` par client sur `$http_x_forwarded_groups` (correspondance exacte d'un élément de la liste) ; `dist/clients-config/snippets/` : `espaces.conf` (un `location /<id>/` par client, qui renvoie 403 si la variable vaut 0, et la page 404 de l'espace), `csp.conf`, `robots.conf`, `hsts.conf`, `security-headers.conf` ;
- la redirection de `/` : un seul client reconnu → `/<id>/fr/` ; groupe LINAGORA → `/_espaces/` ; aucun → 403 ;
- `dist/clients/_espaces/index.html` : liste des espaces (noms et liens), servie au seul groupe LINAGORA ;
- `dist/clients/_refus/index.html` : page de refus, sans nom de client.

Le groupe LINAGORA vient de `CLIENTS_STAFF_GROUP` (défaut du prototype : `linagora`).

### Contrat avec Twake IAM (hors du code d'Academy)

Twake IAM authentifie la personne (SSO du client fédéré, ou vérification dans un annuaire externe) et émet un attribut de groupes qui contient le `groupe` de son client ; les collaborateurs LINAGORA y ont le groupe LINAGORA. Nom de l'attribut, valeurs des groupes, émetteur et client OIDC : `[À COMPLÉTER]` avec l'équipe Twake IAM.

Exigence de sécurité : l'attribut de groupes est émis par Twake IAM à partir de sa propre correspondance (organisation → groupe Academy), jamais en reprenant tels quels les groupes de l'annuaire d'un client ; ses valeurs appartiennent à un espace de noms maîtrisé et ne contiennent ni virgule ni espace. oauth2-proxy transmet un groupe par ligne d'en-tête, que nginx joint avec « , » : un groupe « x,docaposte » défini chez un client ouvrirait sinon l'espace Docaposte.

### Prototype : simulateur de SSO

`scripts/simulateur-sso.mjs`, Node sans dépendance, **jamais dans une image ni en production**, prend la place d'oauth2-proxy devant le vrai nginx :

- `/oauth2/sign_in` : page « Se connecter en tant que… » (une personne générique par client, les personnes invitées des fichiers `invites.local.yml` présents, un collaborateur LINAGORA, une personne inconnue), qui pose un cookie ;
- toute autre requête : sans cookie, redirection vers `/oauth2/sign_in` ; avec cookie, transmise à nginx après suppression de tout en-tête `X-Forwarded-*` entrant et ajout des en-têtes de la personne choisie ;
- `/oauth2/userinfo` (avatar) et `/oauth2/sign_out` (efface le cookie, retour à `/oauth2/sign_in`).

`deploy/docker-compose.clients-demo.yml` lance l'image nginx de production (`nginxinc/nginx-unprivileged`, même `default.conf` et en-têtes de sécurité) avec `dist/clients/` et `dist/clients-config/` (`conf.d/`, `snippets/`) montés, sur un réseau interne ; seul le simulateur est exposé, sur `127.0.0.1:4330` (tunnel SSH `ssh -L 4330:localhost:4330 <user>@<vps>`).

### Espaces du prototype

Deux partenaires réels. Leur contenu propre n'est pas inventé : les pages et blocs réservés portent `[À COMPLÉTER]`, à rédiger avec chacun ; seul le message d'accueil (« Bienvenue dans l'espace … ») est écrit.

- **Docaposte** (`clients/docaposte/`, groupe `docaposte`) : tous les modules de `src/data/modules.ts` ; page réservée `mon-espace/index` en français seulement (montre le repli de langue) ; un bloc `<Client id="docaposte">` dans la page Space.
- **Mauritius Telecom** (`clients/mauritius-telecom/`, groupe `mauritius-telecom`) : Mail, Chat, IA ; page réservée `mon-espace/index` en français et en anglais ; un bloc `<Client id="mauritius-telecom">` dans la page Mail (FR et EN).

Logos : non fournis (ce sont des marques, on ne les télécharge pas) ; l'en-tête affiche le nom, et l'affichage du logo est testé sur des configurations d'exemple. Adresses des instances : `[À COMPLÉTER]` ; le bouton « Ouvrir … » apparaîtra quand elles seront renseignées. Les groupes définitifs viendront de Twake IAM.

Chaque page et bloc réservé contient une sentinelle unique (`SENTINELLE-CLIENT-DOCAPOSTE-2c9d`, `SENTINELLE-CLIENT-MAURITIUS-8e41`).

Scénario de démonstration : la personne invitée de Mauritius Telecom (ou la personne générique) voit Mail, Chat et IA et sa page, puis reçoit un refus sur `/docaposte/` ; une personne invitée de Docaposte voit tous les modules et la page Docaposte, jamais celle de Mauritius Telecom ; le collaborateur LINAGORA passe de l'un à l'autre depuis `/_espaces/` ; la personne inconnue est refusée.

## 4. Tests et erreurs

### Tests unitaires (`npm test`)

- Validation de `client.yml` (chaque erreur bloquante de la section 1).
- `currentBuild()` et `isVisible()` avec `KB_CLIENT` ; filtrage par module, pages d'action comprises.
- Plugin de blocs : `<Client>` gardé pour le bon client, retiré ailleurs ; échec pour un `id` inconnu, un import renommé, un `.md`.
- Liens avec `base` (`/docaposte/fr/…`) et sans (`/fr/…`).
- Génération de `acces-maps.conf`, `espaces.conf` et des redirections à partir de configurations d'exemple.

### Test de fuite étendu

`check-leaks` accepte les builds `client:<id>`. `npm run check:leaks` construit le public et chaque client, puis vérifie :

- public : aucune sentinelle de client ni de l'interne ;
- chaque client : ses sentinelles présentes ; aucune sentinelle ni phrase de bloc réservé d'un autre client ou de l'interne ; aucune URL de page d'un module non souscrit (HTML, sitemap, index Pagefind décompressé) ; ni le nom ni le logo d'un autre client ;
- interne (dans `npm run check`, après `build:interne`) : aucune sentinelle de client ;
- tous les builds : aucun nom de client hors de son espace (« Docaposte », « Mauritius Telecom ») ; aucune adresse e-mail d'un fichier `invites.local.yml` présent, dans aucun build.

`check:links` passe sur chaque build client.

### Contrôle d'accès (`npm run check:acces-clients`)

Demande Docker, donc hors de `npm run check`. Lance le simulateur et nginx, puis vérifie les codes : Mauritius Telecom → 200 sur `/mauritius-telecom/fr/`, 403 sur `/docaposte/fr/`, `/docaposte/_astro/…`, `/docaposte/pagefind/…` et `/_espaces/` ; LINAGORA → 200 sur les deux espaces et `/_espaces/` ; inconnu → 403 partout ; `/` redirige selon la personne ; un en-tête `X-Forwarded-Groups` forgé par le navigateur est ignoré.

### Erreurs

Client inconnu, configuration invalide, logo manquant, `<Client>` mal employé : le build échoue avec un message en français. Mieux vaut un build cassé qu'un espace mal configuré.

## Hors du prototype (étapes suivantes)

1. Client OIDC dans Twake IAM, attribut de groupes, groupe LINAGORA réel ; comptes des personnes invitées de Docaposte et de Mauritius Telecom (ou fédération de leur SSO), pour un accès réel.
2. Image `clients` (Dockerfile), manifestes Kubernetes (oauth2-proxy + nginx, NetworkPolicy), domaine définitif.
3. Intégration continue : un build et un test de fuite par client ; échec si l'un fuit.
4. Contenus réservés de Docaposte et de Mauritius Telecom, rédigés avec eux ; logos officiels et adresses de leurs instances.
5. Documentation contributeur (`CONTRIBUTING.md`, page « Contribuer », compétence de rédaction) : créer un client, une page réservée, un bloc `<Client>`.

## Complément : accueil HTML personnalisé

Cette personnalisation est une proposition développée sur la branche de travail. Elle reste à valider et ne modifie pas les décisions historiques décrites ci-dessus.

Un [modèle d’accueil client](../../modeles/accueil-client/README.md), inspiré d’une situation de crise, fournit des fichiers à adapter au contexte et aux ressources du client.

Un espace client peut remplacer le contenu de son accueil tout en conservant l’en-tête, le pied de page et les règles d’accès historiques. Sans le champ `homepage`, l’accueil historique reste affiché. Les pages MDX de « Mon espace » ne changent pas.

Dans `clients/<identifiant>/client.yml`, indiquez un fragment HTML français et, si nécessaire, sa traduction et sa feuille CSS.

```yaml
homepage:
  fr: homepage.fr.html
  en: homepage.en.html
  css: homepage.css
brandLogo: brand-logo.svg
```

Les chemins sont relatifs au dossier du client. Le fichier français est obligatoire. Si le fichier anglais n’est pas déclaré, son contenu reprend le fragment français. Les données insérées restent dans la langue active. Un fichier déclaré mais absent ou invalide provoque une erreur au démarrage ou au build.

Le champ facultatif `brandLogo` remplace le logo Twake dans l’en-tête du client. Les noms acceptés sont `brand-logo.svg`, `brand-logo.png` et `brand-logo.webp`. Le champ historique `logo` continue de désigner le logo du client affiché à côté.

Le HTML doit être un fragment sans balises `html`, `head` ou `body`. Les scripts, formulaires, iframes, SVG intégrés, styles en ligne et attributs événementiels sont refusés. Les images doivent être placées dans `media/`, utiliser un format PNG, JPEG, WebP ou GIF et posséder un attribut `alt`. Seules les images référencées sont incluses dans le build du client.

```html
<section class="introduction">
  <h1>Bienvenue chez {{ client.nom }}</h1>
  <p>{{ client.accueil }}</p>
  <a href="{{ instance:mail }}">Ouvrir la messagerie</a>
  <a href="{{ page:mon-espace }}">Mon espace</a>
  <img src="media/illustration.png" alt="Présentation de l’espace">
  <twake-modules columns="3"></twake-modules>
</section>
```

Les variables textuelles disponibles sont `client.nom`, `client.accueil` et `langue`. Les liens dynamiques utilisent `instance:<module>` ou `page:<chemin>`. Un lien dont la destination n’existe pas est retiré. Les modules et pages sont ceux du build courant.

Une adresse propre à une page peut aussi être placée directement dans son attribut `href`. Les liens HTTPS, les liens d’ancre, les adresses e-mail `mailto:` et les numéros `tel:` simples sont acceptés par la validation.

Les composants disponibles sont `<twake-client-logo>`, `<twake-modules>`, `<twake-module-icon module="mail">`, `<twake-module-actions module="mail">`, `<twake-search>` et `<twake-home-videos>`. Fermez chaque balise explicitement. Les composants de module sont masqués si le module n’est pas configuré. Le nombre de colonnes accepte les entiers de 1 à 5. La taille d’une icône accepte les entiers de 16 à 128.

Pour personnaliser facultativement la description et ajouter des liens documentaires dans une carte de `<twake-modules>`, ajoutez par exemple dans `client.yml` :

```yaml
cartes_modules:
  chat:
    description:
      fr: Échangez avec votre équipe en temps réel.
      en: Chat with your team in real time.
    ressources:
      - page: modules/chat/discuter-par-equipe
```

La clé doit correspondre à un module souscrit. Chaque ressource indique le chemin d’une page documentaire, sans langue ni préfixe client. Son titre sert de libellé et le lien n’apparaît que si la page est disponible dans l’espace. Sans personnalisation, la carte conserve sa présentation et sa description habituelles. La description anglaise utilise le texte français si elle est absente. La carte reste entièrement cliquable lorsqu’elle ne contient aucun lien de ressource disponible. Ces paramètres concernent la grille de l’accueil HTML personnalisé.

La recherche utilise la présentation compacte par défaut. Pour afficher la barre de recherche du haut de page, utilisez `<twake-search variant="hero"></twake-search>`. Les deux variantes ouvrent la recherche historique.

Pour afficher la sélection de vidéos de l’accueil historique, utilisez `<twake-home-videos title="Une minute pour s’y mettre"></twake-home-videos>`. La sélection respecte les pages disponibles dans l’espace client.

Pour afficher un élément uniquement lorsque sa destination existe, ajoutez par exemple `data-twake-requires="instance:mail"`, `data-twake-requires="module:mail"` ou `data-twake-requires="page:mon-espace"`. Ce filtre ne remplace pas les autorisations d’accès.

La feuille CSS est analysée puis limitée au contenu personnalisé. Les règles `@media` et `@supports` sont acceptées. Les imports, URL CSS, variables personnalisées, animations, positionnements, transformations et sélecteurs globaux ou voisins sont actuellement refusés. Les images dans les feuilles CSS et les polices locales ne sont pas encore prises en charge.

Après modification de `client.yml`, du HTML ou du CSS de l’accueil, redémarrez le serveur de développement. Ces fichiers sont chargés au démarrage de la configuration Astro.
