---
name: twake-academy-accueil-client
description: Créer ou adapter l’accueil HTML personnalisé d’un espace client Twake Academy. À utiliser pour intégrer une page d’accueil client en français et en anglais, réutiliser les composants standards et vérifier son rendu.
---

# Créer un accueil client personnalisé

Lis `CLAUDE.md`, `docs/SPEC.md`, `docs/DESIGN.md` et `docs/superpowers/specs/2026-11-21-espaces-clients-design.md`. Cette documentation décrit les champs YAML, les balises et leurs limites. Le modèle `docs/modeles/accueil-client/` fournit un exemple d’accueil de crise et un README pour l’adapter. Utilise-le comme point de départ si le contexte convient, sans imposer sa présentation à tous les clients. Complète ses informations avec les données validées pour le client et respecte sa configuration existante.

## Règles non négociables

1. **Périmètre** : vérifie la branche et l’état du dépôt. Respecte les modifications présentes et travaille dans le dossier du client concerné, sans modifier les autres espaces.
2. **Sources et confidentialité** : utilise uniquement les informations et ressources fournies ou validées pour le client. N’invente ni procédure, ni adresse, ni numéro de téléphone. Ne place aucun secret ou lien de partage confidentiel dans les fichiers à partager.
3. **Fonctionnement historique** : conserve l’en-tête, le pied de page, les règles d’accès et les pages MDX de « Mon espace ». Sans `homepage`, l’accueil historique reste affiché. Ne modifie pas les modules ou les instances sans nécessité liée à la demande.
4. **Réutilisation** : utilise les balises et composants standards. Ne duplique pas la logique de recherche, de vidéos ou de filtrage. Les conditions d’affichage ne sont pas des autorisations et ne filtrent pas les mentions rédigées en texte libre.
5. **Accessibilité et médias** : utilise des titres structurés, des liens explicites et des contrastes adaptés. Vérifie la navigation au clavier. Place les images autorisées dans `media/`, jamais dans `public/`, et renseigne leur texte alternatif.
6. **Isolation** : ne place pas le contenu réservé d’un client dans un fichier commun. Les exemples marqués pour la recette locale ne doivent pas être publiés.

## Comprendre la demande

Le contexte et l’objectif sont indispensables. Identifie le client, le public, la situation d’utilisation et ce que l’accueil doit permettre de faire. Si ces informations ne figurent pas dans la demande ou les fichiers disponibles, pose une question ciblée avant de concevoir les contenus concernés. Continue les vérifications indépendantes pendant l’attente.

Recense les contenus et procédures prioritaires, les modules souscrits, les pages et adresses disponibles, les coordonnées d’assistance, le logo, la charte graphique et les langues demandées. Vérifie les informations déjà fournies avant de les demander. Distingue les faits validés, les propositions à relire et les éléments manquants. N’affiche pas une adresse fictive comme si elle donnait accès à un service réel.

## Créer et intégrer l’accueil

Pour un nouvel accueil, prépare par défaut les fichiers ci-dessous. Pour une modification ciblée, limite les changements à la demande.

```text
clients/<identifiant>/
  client.yml
  homepage.fr.html
  homepage.en.html
  homepage.css
  media/                   images utilisées par l’accueil
```

Déclare les fichiers dans `client.yml` sans écraser ses autres champs :

```yaml
homepage:
  fr: homepage.fr.html
  en: homepage.en.html
  css: homepage.css
```

Le fichier français est obligatoire et tous les fichiers déclarés doivent exister. Si la version anglaise n’est pas déclarée, le HTML français sert de repli. Traduis les contenus sans ajouter de faits et signale les traductions à valider. Configure `brandLogo` seulement si le remplacement du logo principal est demandé. Le champ historique `logo` conserve son rôle.

Prépare les fichiers et utilise les balises existantes. Lance les vérifications du projet pour valider le HTML et le CSS, puis prévisualise la page afin de vérifier les balises et le rendu des composants Astro. Les commandes de démarrage et de build exécutent les validateurs du projet et produisent le rendu. Corrige les erreurs détectées et signale toute vérification impossible. En cas de doute sur le comportement, consulte `src/lib/custom-home/html.mjs`, `src/lib/custom-home/css.mjs` et `src/components/custom-home/Node.astro`.

## Composer la page

- **Données** : `{{ client.nom }}`, `{{ client.accueil }}` et `{{ langue }}` utilisent les données de l’espace et la langue active.
- **Liens** : utilise par exemple `{{ instance:mail }}` ou `{{ page:mon-espace }}` après vérification des modules et pages disponibles. Un lien dynamique sans destination est retiré. Pour masquer aussi le texte qui l’accompagne, utilise `data-twake-requires` sur l’élément concerné.
- **Modules** : crée une seule section présentant les outils avec une seule balise `<twake-modules>`. La grille utilise les pages de modules disponibles dans le build client. Vérifie qu’une page existe pour chaque module attendu. N’ajoute pas une seconde grille présentant les mêmes outils ou les mêmes liens sous forme de besoins, sauf demande explicite.
- **Personnalisation des cartes** : pour ajouter une description ou des liens directs vers des guides, configure facultativement `cartes_modules` dans `client.yml` selon `docs/superpowers/specs/2026-11-21-espaces-clients-design.md`. Le titre de chaque page sert de libellé et les ressources indisponibles sont masquées. Sans configuration, la carte conserve son rendu standard. Une carte avec ressources possède des liens distincts, elle n’est pas entièrement cliquable. Un nouveau module utilise sa carte standard tant qu’aucune personnalisation ne lui est associée.
- **Autres composants** : utilise selon les besoins `<twake-client-logo>`, `<twake-module-icon>`, `<twake-module-actions>`, `<twake-search>` et `<twake-home-videos>`. Ferme chaque balise explicitement et respecte les paramètres documentés.
- **Cartes manuelles** : si l’utilisateur demande expressément une présentation éditoriale différente, indique que les cartes écrites une par une dans le HTML devront être mises à jour lors de l’ajout d’un module.

Le HTML est un fragment, sans balises `html`, `head` ou `body`. Les scripts, formulaires, iframes, SVG intégrés, styles en ligne, attributs événementiels et `srcset` sont refusés. Les images acceptées sont PNG, JPEG, WebP et GIF. Le CSS accepte `@media` et `@supports`, mais refuse notamment les imports, URL, variables, animations, positionnements et sélecteurs globaux ou voisins. Ne contourne pas les validateurs.

## Exemple de démonstration local

Pour un espace demandé uniquement pour la recette, crée `clients/<identifiant>/.recette-locale`. Vérifie que le marqueur exclut l’espace de la liste des clients publiés et empêche son build client, selon `src/config/clients.mjs` et `astro.config.mjs`. Si le dossier doit aussi rester hors du contexte Docker, ajoute `clients/<identifiant>` à `.dockerignore` et vérifie cette règle séparément.

Signale les contenus de démonstration dans les deux langues. Sans numéro de test confirmé, omets le numéro et le lien `tel:`. Ne copie aucun lien privé d’un client réel. Signale les fichiers locaux inutiles, notamment `.DS_Store`, avant tout partage.

## Vérifier avant la pull request

Contrôle les contenus des deux langues, les textes alternatifs, les liens, les modules exclus et les cas où une instance ou une page est absente. Vérifie qu’aucune section ne répète les outils et ressources déjà présentés par `<twake-modules>`, sauf demande explicite. Prévisualise les deux versions sur ordinateur et mobile, puis vérifie la recherche, les vidéos et le retour à l’accueil historique sans `homepage`.

Depuis la racine du dépôt, lance les contrôles adaptés à la modification :

```bash
node --test src/config/clients.test.mjs src/lib/custom-home/*.test.mjs src/lib/module-pages.test.mjs  # tests ciblés
npm run check  # tests, images, Astro, fuites, builds, index MCP et liens
```

Vérifie aussi le client avec `KB_CLIENT=<identifiant> npx astro check`. Pour un client autorisé au build, lance `KB_CLIENT=<identifiant> npx astro build` et contrôle `dist/clients/<identifiant>/`, notamment l’absence des données privées d’autres clients. Pour un exemple local, utilise `KB_CLIENT=<identifiant> npm run dev` et ne contourne pas l’interdiction de build. Les fichiers HTML, CSS et YAML sont chargés au démarrage. Relance le serveur concerné après leur modification, avec l’accord de son propriétaire.

### Cache et serveurs actifs

`.astro/content-modules.mjs` est partagé entre les serveurs et les builds du dépôt. Un build ou un serveur lancé pour un autre client peut le réécrire et provoquer `UnknownContentCollectionError` sur « Mon espace » d’un serveur actif.

Avant un build ou un nouveau serveur, repère les processus Node avec `lsof -iTCP -sTCP:LISTEN -P | grep node`. Identifie les serveurs du projet, leurs ports et leurs clients lorsque c’est possible. Cette commande seule ne donne pas nécessairement `KB_CLIENT`. Ne stoppe pas le serveur de l’utilisateur sans son accord. Si le build risque de le perturber et que le serveur ne peut pas être arrêté, reporte le build et signale-le. Un autre port avec `--ignore-lock` ne supprime pas le partage du cache.

Après un build ou un redémarrage, vérifie les pages « Mon espace » attendues en français et en anglais sur les serveurs concernés. `curl -s -o /dev/null -w '%{http_code}' <url>` contrôle le code HTTP, mais un code 200 ne garantit pas la justesse du contenu. Si l’erreur apparaît, relève-la et, avec l’accord du propriétaire, relance le serveur avec le même `KB_CLIENT`. Il s’agit d’une solution provisoire. Si l’erreur persiste ou réapparaît sans commande concurrente, poursuis le diagnostic.

## Préparer le partage

Présente les fichiers modifiés, la commande de prévisualisation, les informations à compléter, les tests réussis, les échecs et les limites. Ne déclare pas un contrôle réussi sans l’avoir effectué. Pour une pull request, décris le besoin, le résultat, les contrôles et les validations restantes. N’ajoute que des captures relues, sans donnée confidentielle.

Utilise une branche et une pull request par sujet. Si un commit est demandé, rédige son message en français. GitHub relance les contrôles de `npm run check`. Ne fais pas de commit ni de push sans instruction de l’utilisateur. Avant déploiement, fais valider le rendu, les contenus, les traductions, les liens et l’identité visuelle. Ne lance jamais `scripts/deploy-k8s.sh` et ne pousse jamais sur `main`. Seul le mainteneur publie le site et tient le journal des nouveautés.
