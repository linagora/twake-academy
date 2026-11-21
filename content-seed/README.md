# Contenus de départ

Pages rédigées à partir de la présentation de référence (`docs/sources/presentation-twake-v7.fr.md`).

- `fr/modules/` : les 10 modules en français.
- `en/modules/mail.mdx` : Twake Mail en anglais (les autres modules utiliseront le repli sur le français avec bandeau).

À l'intégration :

- placer ces fichiers dans `src/content/docs/<langue>/modules/<module>/index.mdx` (ou la structure retenue) ;
- ajouter en tête de chaque fichier les `import` des composants utilisés (`<Videos />`, `<Interne>`) ;
- `A_COMPLETER` dans `youtube:` ou `playlist:` signifie « vidéo pas encore tournée » (voir SPEC § 4.2) ;
- `mail.mdx` (FR) contient un bloc `<Interne>` réel : il sert aussi d'exemple pour le test de fuite.
