# Personnaliser un espace client

Chaque espace est configuré dans `clients/<identifiant>/client.yml`. Le nom, le groupe et les modules restent obligatoires. Le logo, les adresses des applications et le message d’accueil fonctionnent comme sur la version de référence.

## Bandeau d’accueil

Le bloc `hero` est facultatif. Chaque champ absent conserve sa valeur habituelle. Le titre et la description sont des textes traduits. Le français est obligatoire et sert de repli lorsque la traduction anglaise manque.

```yaml
hero:
  titre: { fr: Bienvenue, en: Welcome }
  description:
    fr: Retrouvez vos guides.
    en: Find your guides.
  disposition: centre
  recherche: false
```

Les dispositions prises en charge sont `modules`, `centre`, `panneau` et `illustration`. La disposition par défaut affiche les modules. La recherche est active par défaut. La valeur `false` masque la barre de recherche. Les suggestions historiques sont également masquées. Une configuration de recherches fréquentes sous forme d’objet permet de les afficher indépendamment.

Le bandeau peut aussi recevoir les champs traduits `badge` et `sous_titre`. Les couleurs `couleur_fond`, `couleur_titre` et `couleur_texte` sont facultatives et utilisent un code hexadécimal à six chiffres. Pour la grille de modules, `modules` définit une liste ordonnée de modules souscrits et `colonnes_modules` accepte une valeur de 2 à 6. Une liste vide masque la grille. `recherches_frequentes` accepte toujours une liste de textes traduits. Dans ce format, les boutons lancent une recherche. Une liste vide les masque.

Pour afficher des liens indépendamment de la barre de recherche, utilisez un objet. Les destinations sont déclarées dans `liens` et peuvent pointer vers une page, une ancre ou une adresse externe autorisée. Une liste d’éléments vide ne produit aucun conteneur. L’absence de la propriété conserve les suggestions habituelles.

```yaml
liens:
  guide-mail: { page: modules/mail }
hero:
  recherche: false
  recherches_frequentes:
    actif: true
    titre: { fr: Accès rapides, en: Quick links }
    couleur_texte: '#ffffff'
    couleur_fond: '#203354'
    couleur_bordure: '#465675'
    couleur_texte_survol: '#ffffff'
    couleur_fond_survol: '#2459a6'
    couleur_bordure_survol: '#ffffff'
    elements:
      - titre: { fr: Découvrir la messagerie, en: Discover Mail }
        lien: guide-mail
```

Les couleurs sont facultatives et doivent comporter six chiffres hexadécimaux. Utilisez `actif: false` pour masquer explicitement la section. La vérification du contraste reste nécessaire lorsque les couleurs sont personnalisées.

La disposition `illustration` utilise une image rangée dans `clients/<identifiant>/media/`. Le texte alternatif français est obligatoire. La position peut être `gauche` ou `droite`.

```yaml
hero:
  disposition: illustration
  image:
    fichier: media/guide.svg
    texte_alternatif: { fr: Illustration du guide, en: Guide illustration }
    position: droite
```

## Destinations et boutons

Une destination peut être déclarée dans `liens` sous la forme d’une page interne, sans langue ni préfixe, ou d’une adresse HTTPS, `mailto:` ou `tel:`. Un bouton du bandeau référence son identifiant. Les pages internes sont vérifiées dans l’espace construit et leur adresse utilise le préfixe et la langue du site.

```yaml
liens:
  guide-mail:
    page: modules/mail
hero:
  boutons:
    - titre: { fr: Consulter Mail, en: Read about Mail }
      lien: guide-mail
```

Le panneau d’informations est facultatif. Pour l’afficher, choisir la disposition `panneau` et renseigner son titre et ses éléments. Chaque élément peut contenir un texte et une référence de lien.

```yaml
liens:
  guide-mail:
    page: modules/mail
hero:
  disposition: panneau
  panneau:
    titre: { fr: Informations utiles, en: Useful information }
    elements:
      - titre: { fr: Découvrir Mail, en: Discover Mail }
        lien: guide-mail
```

Les listes `boutons` et `elements` acceptent une liste vide. Une clé inconnue, une valeur de type incorrect, une référence absente ou une destination non autorisée provoque une erreur de validation. Ces réglages sont publiés dans l’espace construit. Ne placez aucun mot de passe ni secret dans ce fichier.

Le catalogue Templates présente les variantes disponibles en développement et fournit des exemples YAML à adapter au fichier du client.

## Navigation du header

Sans bloc `navigation`, le menu client habituel reste affiché. `masquer` permet de retirer certaines rubriques sans modifier les autres. Les clés disponibles sont `mySpace`, `why`, `features`, `mcp`, `videos`, `guides` et `admin`. Masquer une entrée ne retire pas la page ni son accès.

```yaml
navigation:
  masquer: [why]
```

La liste facultative `header` remplace le menu par les entrées indiquées, dans cet ordre. Une entrée peut reprendre une rubrique par sa `cle` ou utiliser un `titre` traduit et un `lien` nommé. Une liste vide masque toutes les entrées. Le sélecteur de langue et la recherche restent indépendants.

```yaml
liens:
  guide-mail:
    page: modules/mail
navigation:
  header:
    - cle: mySpace
    - cle: videos
    - titre: { fr: Guide Mail, en: Mail guide }
      lien: guide-mail
```

Une rubrique dont la page n’est pas présente dans l’espace n’est pas affichée. Une page interne personnalisée absente provoque une erreur de construction. Les clés `masquer` s’appliquent aussi aux rubriques reprises dans `header`.

Les champs facultatifs `navigation.couleur_fond` et `navigation.couleur_liens` acceptent un code hexadécimal à six chiffres. Ils s’appliquent à l’en-tête. Une entrée de `header` peut recevoir `bouton: true` pour être présentée comme une action. Le nom et le logo continuent d’utiliser les champs `nom` et `logo` du client.

## Menu latéral

Pour conserver le menu commun tout en excluant certaines rubriques, ajoutez leurs identifiants dans `navigation.lateral_masquer`. Cette règle exclut leurs pages de l’espace et de son index de recherche. Une adresse directe vers une page exclue redirige vers l’accueil du client. Les identifiants disponibles sont `pourquoi`, `modules`, `guides`, `administration`, `technologies`, `securite`, `ecosysteme`, `deployer`, `faq` et `interne`.

La FAQ commune retire les questions qui renvoient à une page exclue ou à un module non souscrit. Si une question renvoie à plusieurs guides et que l’un d’eux est exclu, toute la question est retirée. Cette sélection repose sur les liens présents dans les questions et leurs réponses.

Après avoir retiré un module, vérifiez manuellement la FAQ et les pages conservées. Les mentions sans lien peuvent rester visibles. Dans les autres pages, le texte d’un lien vers une page exclue reste affiché, même si le lien est retiré.

```yaml
navigation:
  lateral_masquer: [technologies, ecosysteme]
```

La clé `navigation.lateral` remplace la liste des rubriques du menu latéral et du menu mobile. Son absence conserve le menu commun. Une liste vide le masque. Définissez les rubriques dans l’ordre souhaité. Chaque rubrique contient soit un `lien` déclaré dans `liens`, soit une liste `elements`. Trois niveaux sont possibles. `actif: false` masque une entrée et ses éventuels enfants. Les pages restent disponibles et ne sont pas supprimées du site. La règle `lateral_masquer` ne s’utilise pas avec `lateral`.

```yaml
liens:
  guide-mail:
    page: modules/mail
navigation:
  lateral:
    - titre: { fr: Modules, en: Modules }
      elements:
        - titre: { fr: Mail, en: Mail }
          lien: guide-mail
          icone: info
```

Les icônes disponibles sont `info`, `external`, `globe`, `shield` et `arrow-right`. Les pages internes sont vérifiées dans l’espace construit. Un lien vers une page absente de cet espace provoque une erreur à la construction.

Les couleurs du menu latéral personnalisé peuvent être précisées avec `navigation.couleur_lateral_fond` et `navigation.couleur_lateral_texte`. Ces champs utilisent des valeurs hexadécimales à six chiffres. Ils s’appliquent au menu déclaré dans `navigation.lateral`. Le menu commun conserve ses couleurs habituelles.

## Sections de l’accueil

`page_accueil.blocs` remplace les sections communes situées sous le bandeau. Si `page_accueil` est absent, l’accueil existant est conservé. Une liste vide masque toutes ces sections. Sans entrée `hero` dans la liste, le bandeau reste au début de la page. Pour le déplacer, insérez une entrée `type: hero` à l’endroit souhaité. Elle utilise la configuration définie dans la section `hero`. Une seule entrée est autorisée. Avec `actif: false`, le bandeau est masqué et le titre de la page reste accessible aux lecteurs d’écran.

Les types disponibles sont `cartes-editoriales`, `cartes-icones`, `cartes-images`, `texte-image`, `multimedia`, `etapes`, `deux-colonnes` et `bandeau`. Un bloc possède un identifiant unique, un titre traduit, un surtitre et une description facultatifs, un nombre de colonnes de 1 à 5 et une liste d’éléments. Le champ `actif: false` masque un bloc. Les éléments peuvent avoir un titre, une description, un surtitre, un lien nommé, un libellé de lien traduit, une icône et une mise en avant. Les icônes disponibles sont `info`, `external`, `globe`, `shield` et `arrow-right`. Le bloc `texte-image` possède un champ `image` obligatoire. Les cartes de type `cartes-images` peuvent avoir chacune leur champ `image`. Ces champs utilisent la même structure que l’image du hero.

Le bloc `multimedia` sélectionne des vidéos déjà présentes dans les pages de l’espace. Chaque référence associe le chemin de la page au rang de la vidéo, en commençant par zéro. Une référence inexistante ou une vidéo indisponible provoque une erreur de construction. Le lecteur ne contacte YouTube qu’après un clic.

```yaml
liens:
  videos:
    page: videos
page_accueil:
  blocs:
    - id: videos
      type: multimedia
      titre: { fr: Vidéos, en: Videos }
      videos: ['modules#0', 'modules/mail#0']
      lien_bibliotheque: videos
```

```yaml
page_accueil:
  blocs:
    - id: ressources
      type: cartes-editoriales
      titre: { fr: Vos ressources, en: Your resources }
      colonnes: 2
      elements:
        - titre: { fr: Guide Mail, en: Mail guide }
          lien: guide-mail
        - titre: { fr: Présentation, en: Overview }
          mise_en_avant: true
```

Déclarez `guide-mail` dans `liens` pour utiliser cet exemple. Les blocs apparaissent dans l’ordre du fichier. Les champs `couleur_fond`, `couleur_titre`, `couleur_texte` et `couleur_liens` sont facultatifs. Ils acceptent un code hexadécimal à six chiffres. Ils peuvent être définis sur le bloc et sur chaque élément. La couleur d’un élément prend priorité sur celle du bloc. Vérifiez le contraste entre les textes et leur fond.

Les blocs de cartes, étapes, texte et image, deux colonnes, multimédia et bandeau acceptent aussi une liste `boutons`. Chaque bouton utilise une destination déclarée dans `liens`. La liste peut contenir plusieurs boutons, dans l’ordre souhaité. Une liste vide ne produit aucun bouton. Cette liste est distincte des liens de chaque carte ou étape.

```yaml
liens:
  guide: { page: modules/mail }
  assistance: { url: 'mailto:support@twake.app' }
page_accueil:
  blocs:
    - id: ressources
      type: cartes-editoriales
      titre: { fr: Ressources, en: Resources }
      couleur_fond: '#ffffff'
      couleur_titre: '#102249'
      couleur_texte: '#52627a'
      couleur_liens: '#ad1735'
      couleur_bouton_fond: '#102249'
      couleur_bouton_texte: '#ffffff'
      boutons:
        - titre: { fr: Consulter le guide, en: Read the guide }
          lien: guide
        - titre: { fr: Contacter l’assistance, en: Contact support }
          lien: assistance
```

Les champs de couleur sont facultatifs. Ils utilisent un code hexadécimal à six chiffres. Vérifiez le contraste entre le texte et son fond. Le Hero accepte aussi les champs `couleur_bouton_fond` et `couleur_bouton_texte` ainsi qu’une liste de boutons. Une couleur non renseignée conserve la valeur du thème.

## Pied de page et bouton flottant

Le bloc `footer.colonnes` remplace les colonnes de liens du pied de page, sur les pages qui en disposent déjà. S’il est absent, les colonnes communes restent affichées. Une liste vide supprime les colonnes. Les autres paramètres sont indépendants et conservent leurs valeurs habituelles lorsqu’ils ne sont pas renseignés.

```yaml
footer:
  logo: aucun
  nom: { fr: Mon organisation, en: My organization }
  description: { fr: Votre espace documentaire, en: Your documentation workspace }
  couleur_fond: '#102249'
  couleur_titres: '#ffffff'
  couleur_texte: '#dce6f6'
  couleur_liens: '#ffffff'
  colonnes:
    - titre: { fr: Ressources, en: Resources }
      liens:
        - titre: { fr: Guide Mail, en: Mail guide }
          lien: guide-mail
```

Le champ `logo` accepte `linagora`, `client` ou `aucun`. La valeur `client` utilise le logo déclaré à la racine du fichier. Les couleurs doivent être écrites au format hexadécimal à six chiffres. Choisissez des couleurs suffisamment contrastées. Le champ traduit `copyright` et le champ `mentions_legales` sont facultatifs. `mentions_legales` référence une destination déclarée dans `liens`.

Un bouton flottant est facultatif. Il utilise un lien déclaré dans `liens` et peut être placé à gauche ou à droite. `mobile: false` le masque sur les petits écrans. En l’absence du bloc ou avec `actif: false`, aucun bouton n’est affiché.

```yaml
bouton_flottant:
  titre: { fr: Guide Mail, en: Mail guide }
  lien: guide-mail
  position: bas-droite
  mobile: true
  ordinateur: true
  icone: info
  couleur_fond: '#102249'
  couleur_texte: '#ffffff'
  taille: normal
  forme: pilule
  nouvel_onglet: false
```

Les liens utilisés dans ces exemples doivent être déclarés au préalable. Les icônes disponibles sont `info`, `external`, `globe`, `shield` et `arrow-right`. Les tailles sont `petit`, `normal` et `grand`. Les formes sont `arrondi` et `pilule`. Les couleurs sont exprimées au format hexadécimal à six chiffres. Le choix des pages concernées reste à développer.


Les boutons du hero et des blocs acceptent `fleche: true` pour afficher une flèche. Pour les liens des cartes, la flèche est visible par défaut et peut être masquée avec `fleche: false`. Les couleurs des cartes peuvent être définies sur chaque élément avec `couleur_fond`, `couleur_titre` et `couleur_texte`. Vérifiez la lisibilité des couleurs choisies.

Le bouton flottant accepte `mode: lien`, qui reste le choix par défaut, ou `mode: fenetre`. La fenêtre contient un titre, une description facultative et une liste de liens déclarés dans la section `liens` du client.

```yaml
liens:
  assistance:
    url: 'mailto:support@example.com'
bouton_flottant:
  titre: { fr: Assistance }
  mode: fenetre
  fenetre:
    titre: { fr: Contacter l’assistance }
    description: { fr: Retrouvez les coordonnées utiles. }
    liens:
      - titre: { fr: Envoyer un message }
        lien: assistance
```

Chaque lien de la fenêtre peut recevoir un champ traduit `label`, affiché au-dessus du lien. Les champs `fenetre.couleur_fond`, `fenetre.couleur_texte` et `fenetre.couleur_liens` règlent les couleurs de la fenêtre. Ils acceptent des codes hexadécimaux à six chiffres. Vérifiez le contraste des couleurs choisies.

Pour afficher l’icône d’un module Twake sur une carte, renseignez son identifiant dans le champ `module` de l’élément, par exemple `module: agenda`. Ce champ et `icone` ne peuvent pas être utilisés ensemble sur une même carte. Le catalogue permet de modifier les cartes, leur ordre, leur destination et le nombre de colonnes. Pour une carte avec image, le fichier doit être placé dans le dossier `media` du client et disposer d’un texte alternatif. La prévisualisation du catalogue utilise une illustration d’exemple.

### Image indépendante

Un bloc `image` ajoute un visuel sans titre. Placez le fichier dans `clients/<identifiant>/media/`. Le texte alternatif français est obligatoire et sa traduction anglaise est recommandée.

```yaml
page_accueil:
  blocs:
    - id: illustration
      type: image
      image:
        fichier: media/illustration.webp
        texte_alternatif:
          fr: Schéma du service
          en: Service diagram
      affichage: pleine-largeur
      largeur: 100%
      largeur_max: 1200px
      hauteur: auto
      ajustement: contain
      alignement: centre
      espacement_haut: 24px
      espacement_bas: 24px
```

Les modes `conteneur`, `pleine-largeur` et `plein-ecran` contrôlent la largeur de la section. Le mode plein écran occupe au minimum la hauteur de la fenêtre. Les champs facultatifs `hauteur_max`, `position_image`, `ratio`, `couleur_fond`, `arrondi`, `bordure`, `ombre`, `legende` et `actif` complètent la configuration. Les dimensions acceptent les unités `px`, `rem`, `%`, `vh` et `vw`, ainsi que la valeur zéro. Le ratio prend la forme `16:9` ou `original`.

Pour rendre l’image cliquable, déclarez une destination dans `liens` et renseignez son identifiant dans `lien`. Le catalogue Templates, accessible uniquement en développement local, fournit un formulaire et un extrait YAML. Le contenu documentaire de « Mon espace » reste écrit dans les fichiers MDX du client.

### Grille de modules et vidéos automatiques

Une composition explicite peut contenir un bloc `grille-modules`. Ses cartes proviennent des modules et des pages disponibles dans le build client. Le nombre de colonnes se règle avec `colonnes`.

```yaml
page_accueil:
  blocs:
    - id: modules
      type: grille-modules
      titre: { fr: Vos modules, en: Your modules }
      colonnes: 5
    - id: videos
      type: multimedia
      titre: { fr: Démonstrations, en: Demonstrations }
      videos_automatiques: true
```

La sélection automatique des vidéos utilise les contenus accessibles au build. Pour choisir les vidéos manuellement, renseignez `videos` et omettez `videos_automatiques`. Les deux options ne peuvent pas être utilisées ensemble.
