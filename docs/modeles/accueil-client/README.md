# Modèle d’accueil client

Ce modèle propose un accueil pour une situation de crise. Il ne constitue pas un espace client et ne doit pas être publié en l’état.

1. Copiez le contenu du dossier dans `clients/<identifiant>/` pour un nouvel espace. Pour un espace existant, intégrez uniquement les éléments nécessaires sans écraser sa configuration ou ses pages.
2. Dans `client.yml`, renseignez le nom et le groupe d’accès, puis adaptez les modules et les cartes à la configuration du client. Ajoutez les adresses HTTPS des instances uniquement lorsqu’elles sont confirmées. Le groupe `a-completer` est une valeur provisoire, pas une autorisation d’accès.
3. Complétez les fichiers `homepage.fr.html` et `homepage.en.html` avec le nom du service, les liens de connexion et les coordonnées d’assistance validés. Remplacez les mentions `[À COMPLÉTER]` et `[TO COMPLETE]`. Adaptez les mentions de démonstration et `homepage.css` si nécessaire.
4. Complétez les pages de `docs/fr/` et `docs/en/`, notamment la procédure de connexion et l’assistance. Vérifiez les guides, modules et liens proposés selon les ressources accessibles au client.
5. Si le remplacement du logo principal est demandé, ajoutez un fichier `brand-logo.svg`, `brand-logo.png` ou `brand-logo.webp`, puis déclarez-le avec `brandLogo` dans `client.yml`. Le logo du client utilise le champ historique `logo`.
6. Relisez et faites valider les contenus, les traductions, les adresses, les coordonnées et l’identité visuelle. Vérifiez le rendu et les liens en français et en anglais, sur ordinateur et mobile. Lancez les contrôles indiqués dans la documentation des espaces clients.

Pour un espace réservé à la recette locale, créez un fichier `.recette-locale` dans le dossier du client. Ce marqueur exclut l’espace de la liste des clients publiés et empêche son build client. Pour exclure aussi son dossier du contexte Docker, ajoutez séparément son chemin dans `.dockerignore`.

Les fichiers HTML, CSS et YAML sont chargés au démarrage. Relancez le serveur concerné après une modification, avec l’accord de son propriétaire. Sans le champ `homepage`, l’accueil historique reste affiché.
