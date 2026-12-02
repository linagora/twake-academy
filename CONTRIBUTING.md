# Contribuer à Twake Academy

Ce guide s'adresse aux rédactrices et rédacteurs, sans connaissances techniques. Toutes les pages du site sont de simples fichiers texte au format Markdown, rangés dans le dossier `src/content/docs/`. On les modifie dans le dépôt GitHub du projet, [linagora/twake-academy](https://github.com/linagora/twake-academy) (privé : envoyez votre identifiant GitHub au responsable éditorial pour y accéder), puis une autre personne relit la modification avant publication.

Le guide complet des contributeurs, avec la charte des vidéos et des voix et la configuration d'un agent IA, est dans la version interne du site, rubrique « Contribuer » (`src/content/docs/fr/contribuer/`).

Une règle avant tout : **n'inventez rien.** Chiffres, clients et fonctionnalités doivent venir de la présentation officielle (`docs/sources/presentation-twake-v7.fr.md` et `.en.md`) ou du site officiel d'un composant, cité en lien. Quand une information manque, écrivez `[À COMPLÉTER]`.

## Sommaire

1. [Où sont les pages](#1-où-sont-les-pages)
2. [Modifier une page existante](#2-modifier-une-page-existante)
3. [Créer une page](#3-créer-une-page)
4. [Créer une page action](#4-créer-une-page-action)
5. [Rendre une page publique](#5-rendre-une-page-publique)
6. [Ajouter une vidéo](#6-ajouter-une-vidéo)
7. [Ajouter un bloc interne](#7-ajouter-un-bloc-interne)
8. [Mettre en forme](#8-mettre-en-forme)
9. [Traduire une page](#9-traduire-une-page)
10. [Prévisualiser](#10-prévisualiser)
11. [Faire relire et publier](#11-faire-relire-et-publier)
12. [En cas d'erreur](#12-en-cas-derreur)

## 1. Où sont les pages

```
src/content/docs/
  fr/                        pages en français (langue principale)
    index.mdx                accueil
    modules/
      index.mdx              page « Fonctionnalités »
      mail/
        index.mdx            page Twake Mail
        mail.jpg             capture affichée dans la page
    guides/  administration/  nouveautes/
    avant-vente/  projets/   sections internes
  en/                        traductions anglaises (même nom de fichier)
```

L'adresse d'une page suit son emplacement : `fr/modules/mail/index.mdx` devient `/fr/modules/mail/`.

## 2. Modifier une page existante

Ouvrez le fichier sur GitHub, puis cliquez sur le crayon (**Edit this file**) : GitHub ouvre le fichier dans son éditeur.

Un fichier commence par un en-tête entre deux lignes `---`, puis le texte :

```mdx
---
title: Twake Mail
description: La première messagerie universelle basée sur JMAP…
audience: public
---

## L’essentiel

Le texte de la page…
```

Modifiez le texte, puis passez à l'étape [11](#11-faire-relire-et-publier).

## 3. Créer une page

Le plus sûr est de **copier une page existante** qui ressemble à celle que vous voulez, puis de l'adapter.

1. Sur GitHub, ouvrez le dossier voulu, par exemple `src/content/docs/fr/guides/`, puis **Add file › Create new file**.
2. Créez un fichier dont le nom deviendra l'adresse : `deleguer-sa-boite.mdx`, en minuscules, sans espace ni accent.
3. Collez le contenu de la page copiée et adaptez l'en-tête :

```mdx
---
title: Déléguer sa boîte aux lettres
description: Donner accès à sa boîte mail à une ou un collègue.
audience: public
---

Le texte du guide…
```

| Champ | Obligatoire | Rôle |
|---|---|---|
| `title` | oui | Titre de la page, du menu et de l'onglet |
| `description` | conseillé | Résumé pour les moteurs de recherche et la grille des modules |
| `audience` | conseillé | `public` ou `interne` (voir [5](#5-rendre-une-page-publique)) |
| `sidebar.label` | non | Libellé plus court dans le menu |
| `sidebar.order` | non | Position dans le menu (1, 2, 3…) |

Pour une page de module, il existe aussi `module` (`space`, `mail`, `office`, `visio`, `drive`, `agenda`, `chat`, `ia`, `grist`, `softphone`), qui donne la couleur et l'icône, ainsi que `tagline` (accroche sous le titre) et `tags` (étiquettes).

Pour **ajouter un guide à un module**, créez le fichier dans le dossier du module, par exemple `fr/modules/mail/delegation.mdx`. Le menu affiche alors « Mail » avec la page de présentation et le guide en dessous.

## 4. Créer une page action

Une page action explique **un seul geste** d'un module, pas à pas, avec une capture par étape et une vidéo : par exemple « Activer un message d’absence » dans Mail. Elle se range dans un **dossier à son nom**, dans le dossier du module, avec ses captures à côté :

```
src/content/docs/fr/modules/mail/message-absence/
  index.mdx
  01-parametres.png
  02-reponse-automatique.png
  …
```

1. Copiez le dossier `src/content/docs/fr/modules/mail/message-absence/` et renommez-le (minuscules, tirets, sans accent) : ce nom devient l'adresse de la page.
2. Dans `index.mdx`, adaptez `title`, `description` et `sidebar.order` (la position de la carte dans « Que voulez-vous faire ? » de la page du module). **N'ajoutez pas de ligne `module`** : le module est déduit du dossier.
3. Gardez la structure : la vidéo (`<Videos />`), la ligne **En bref** (le chemin dans l'interface et la durée), puis les étapes dans `<Steps>`, chacune avec sa capture. Reprenez les libellés de l'interface **mot pour mot**, en gras.
4. Les `import` remontent de **six** dossiers jusqu'à `src/` : `import Videos from '../../../../../../components/Videos.astro';` (un de plus que la page du module).
5. Chaque capture a un texte de remplacement qui décrit ce qu'elle montre (`![Le menu des paramètres, avec l’entrée Réponse automatique encadrée](./02-reponse-automatique.png)`).

La page apparaît d'elle-même dans le menu, sous le module, et dans la grille « Que voulez-vous faire ? » de la page du module.

Les captures et les vidéos sont produites par le studio (`studio/README.md`), qui rejoue l'action sur un vrai compte et floute les données personnelles : ne faites pas de captures à la main.

## 5. Rendre une page publique

Il existe deux versions du site, construites à partir des mêmes fichiers :

- **la version publique**, ouverte à tous, ne montre que les pages `audience: public` ;
- **la version interne**, réservée aux collaborateurs LINAGORA (connexion Twake IAM), montre tout.

**Une page sans ligne `audience` est interne.** C'est voulu : une page oubliée ne fuit pas. Pour publier une page, ajoutez `audience: public` dans son en-tête.

Dans la version interne, les pages internes portent un cadenas dans le menu.

## 6. Ajouter une vidéo

Les vidéos sont hébergées sur YouTube. Elles ne se chargent que lorsqu'on clique dessus : aucune requête vers Google avant le clic.

1. Récupérez l'identifiant de la vidéo : dans `https://www.youtube.com/watch?v=abc123XYZ`, c'est `abc123XYZ`.
2. Dans l'en-tête de la page du module, ajoutez ou complétez la liste `videos` :

```yaml
videos:
  - youtube: abc123XYZ
    titre: { fr: "Déléguer sa boîte aux lettres", en: "Delegate your mailbox" }
    description: { fr: "Donner accès à sa boîte à un collègue.", en: "Give a colleague access to your mailbox." }
```

3. Pour la playlist du module, copiez l'identifiant qui suit `list=` dans l'adresse de la playlist :

```yaml
playlist: PLxxxxxxxxxxxx
```

4. Dans le texte, placez le lecteur à l'endroit voulu, avec la ligne `import` en haut du fichier, juste après l'en-tête :

```mdx
import Videos from '../../../../../components/Videos.astro';

<Videos />
```

Pour une page action, ajoutez sous `youtube` la ligne `miniature: ./miniature.png` : l'image produite par le studio, rangée à côté de la page, sert alors de vignette (elle est servie par le site, pas par YouTube).

Une vidéo pas encore tournée s'écrit `youtube: A_COMPLETER` : sa miniature s'affiche avec la mention « Bientôt disponible ». Toutes les vidéos apparaissent aussi dans la vidéothèque (`/fr/videos/`). Activez les sous-titres français et anglais sur YouTube : le lecteur choisit ceux de la langue de la page.

## 7. Ajouter un bloc interne

Dans une page publique, un passage peut être réservé aux collaborateurs : références clients, argumentaires, points d'attention. Entourez-le de `<Interne>` et `</Interne>` :

```mdx
import Interne from '../../../../../components/Interne.astro';

Texte visible par tout le monde.

<Interne>

## Références à citer en rendez-vous

- Conseil National des Barreaux : 20 000 avocats.

</Interne>
```

Le bloc s'affiche sur fond rose avec la mention « Interne · non publié » dans la version interne. Il **n'existe pas du tout** dans la version publique : ni dans la page, ni dans la recherche, ni dans la table des matières. Un test automatique le vérifie avant chaque publication.

Deux règles, contrôlées automatiquement :

- le fichier doit se terminer par **`.mdx`**, pas `.md` ;
- la ligne `import` doit garder le nom **`Interne`**.

Laissez une ligne vide après `<Interne>` et avant `</Interne>`.

## 8. Mettre en forme

| Pour obtenir | Écrire |
|---|---|
| Un intertitre (dans la table des matières) | `## Intertitre` |
| Un sous-titre | `### Sous-titre` |
| Du gras | `**texte**` |
| Une liste | `- élément` |
| Un lien | `[texte](/fr/modules/mail/)` |
| Une image (fichier à côté de la page) | `![Description de l’image](./capture.jpg)` |

**Encadré « Bon à savoir »** :

```mdx
:::tip[Bon à savoir]
JMAP est le successeur d’IMAP.
:::
```

Variantes : `:::note`, `:::caution` (attention) et `:::danger`.

**Cartes « L'essentiel »**, comme sur les pages de module : le texte en gras devient le titre de la carte.

```mdx
import Essentiel from '../../../../../components/Essentiel.astro';

<Essentiel>

- **Rapidité** : usage multi-appareils, envoi d’e-mails en temps réel.
- **Sobriété** : moins de données échangées.

</Essentiel>
```

**Images** : placez le fichier dans le même dossier que la page, jamais dans `public/`. Décrivez toujours l'image entre crochets ; c'est ce que lisent les personnes aveugles.

**Chemins des `import`** : le nombre de `../` dépend de la profondeur du fichier. Copiez la ligne d'une page rangée au même niveau. Pour une page dans `fr/modules/<module>/`, c'est `../../../../../components/…`.

## 9. Traduire une page

1. Copiez le fichier français au **même emplacement** sous `en/` : `fr/modules/drive/index.mdx` donne `en/modules/drive/index.mdx`.
2. Traduisez le texte, le `title`, la `description` et la `tagline`. Gardez les autres champs, et copiez aussi les images si la page en utilise.
3. Les titres de vidéos se traduisent dans la page française, avec le champ `en` de `titre`.

Tant qu'une page n'est pas traduite, la version anglaise affiche la page française avec le bandeau « This page has not been translated yet ».

Les libellés de l'interface (menus, boutons, accueil) se trouvent dans `src/content/i18n/fr.json` et `en.json`.

## 10. Prévisualiser

**Avec l'équipe technique** : GitHub vérifie chaque pull request (les deux versions sont construites, le test de fuite passe), mais ne publie pas d'aperçu. Demandez-en un si besoin.

**Sur votre poste** (une seule installation, puis deux commandes) :

1. Installez [Node.js](https://nodejs.org/) version 24 et Git.
2. Récupérez le projet, puis, dans son dossier, lancez une fois `npm install`.
3. Lancez `npm run dev` et ouvrez http://localhost:4321 : c'est la version interne, avec les blocs internes signalés. Pour voir la version publique, lancez plutôt `npm run dev:public`.

La page se met à jour à chaque enregistrement du fichier.

## 11. Faire relire et publier

1. Enregistrez votre modification sur une **nouvelle branche** : GitHub le propose quand vous validez (**Create a new branch for this commit and start a pull request**).
2. Ouvrez la **pull request** et décrivez ce que vous avez changé, en citant la source des chiffres.
3. GitHub vérifie la page (« Vérifications »). Si elle échoue, le message explique pourquoi (voir [12](#12-en-cas-derreur)).
4. Une personne relit et fusionne : la page est publiée au déploiement suivant.

## 12. En cas d'erreur

| Message | Que faire |
|---|---|
| `<Interne> n'est possible que dans un fichier .mdx` | Renommez le fichier en `.mdx` |
| `importez Interne.astro sous le nom « Interne »` | Écrivez `import Interne from …` |
| `check:leaks ÉCHEC` | Du contenu interne apparaîtrait sur le site public : vérifiez la ligne `audience` et les balises `<Interne>`. Demandez de l'aide si besoin. |
| `check:links ÉCHEC — lien(s) cassé(s)` | Un lien mène à une page qui n'existe pas : corrigez l'adresse |
| `Vidéos pas encore tournées (A_COMPLETER)` | Simple avertissement : la liste des vidéos à tourner |
| Erreur dans l'en-tête (`title`, `audience`…) | Vérifiez l'indentation (deux espaces) et les guillemets |

En cas de doute, ouvrez la pull request quand même et demandez de l'aide dans sa description.
