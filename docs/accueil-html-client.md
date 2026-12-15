# Accueil HTML personnalisé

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

La recherche utilise la présentation compacte par défaut. Pour afficher la barre de recherche du haut de page, utilisez `<twake-search variant="hero"></twake-search>`. Les deux variantes ouvrent la recherche historique.

Pour afficher la sélection de vidéos de l’accueil historique, utilisez `<twake-home-videos title="Une minute pour s’y mettre"></twake-home-videos>`. La sélection respecte les pages disponibles dans l’espace client.

Pour afficher un élément uniquement lorsque sa destination existe, ajoutez par exemple `data-twake-requires="instance:mail"`, `data-twake-requires="module:mail"` ou `data-twake-requires="page:mon-espace"`. Ce filtre ne remplace pas les autorisations d’accès.

## Exemple Mintshelter

La page de démonstration se trouve dans [homepage.fr.html](../clients/mintshelter/homepage.fr.html), avec sa [version anglaise](../clients/mintshelter/homepage.en.html) et sa [feuille CSS](../clients/mintshelter/homepage.css). Elle associe le nom `{{ client.nom }}` aux textes de la page, affiche les icônes des modules configurés et utilise la recherche en variante `hero` ainsi que le composant vidéo historique.

Les accès au canal et aux documents utilisent `{{ instance:chat }}` et `{{ instance:drive }}`. Leurs destinations sont définies dans le fichier client. Les guides utilisent `{{ page:... }}`. L’adresse de connexion propre à cette démonstration est écrite directement dans les fichiers HTML.

Cet espace est réservé à la recette locale. Les liens externes pointent vers `https://twake.app/` et doivent être remplacés par les adresses de votre environnement pour tester les accès. Lancez-le avec `KB_CLIENT=mintshelter npm run dev`.

La feuille CSS est analysée puis limitée au contenu personnalisé. Les règles `@media` et `@supports` sont acceptées. Les imports, URL CSS, variables personnalisées, animations, positionnements, transformations et sélecteurs globaux ou voisins sont actuellement refusés. Les images dans les feuilles CSS et les polices locales ne sont pas encore prises en charge.

Après modification de `client.yml`, du HTML ou du CSS de l’accueil, redémarrez le serveur de développement. Ces fichiers sont chargés au démarrage de la configuration Astro.
