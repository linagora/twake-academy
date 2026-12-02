---
name: twake-academy-page
description: Rédiger ou modifier une page de Twake Academy (base de connaissance Twake.ai, Astro + Starlight, FR/EN, versions publique et interne). À utiliser pour créer une page module, action ou guide, traduire une page, ajouter des captures ou une vidéo YouTube, ou relire une page avant pull request.
---

# Rédiger une page Twake Academy

Lis d'abord `CLAUDE.md`, puis `docs/SPEC.md` et `docs/DESIGN.md` si la tâche touche la structure ou le design. Guide des contributeurs : `src/content/docs/fr/contribuer/` (workflow, charte des vidéos, configuration de l'agent).

## Règles non négociables

1. **Audience** : chaque page déclare `audience: public` ou `audience: interne`. Sans ce champ, la page est interne. Un passage interne dans une page publique va dans un bloc `<Interne>…</Interne>` (fichier `.mdx` seulement). Le contenu interne ne doit jamais atteindre le build public : `npm run check:leaks` le vérifie.
2. **Ne rien inventer** : chiffres, clients, fonctionnalités et libellés viennent de `docs/sources/presentation-twake-v7.{fr,en}.md`, de `content-seed/`, d'un relevé dans l'application ou du site officiel d'un composant (cité en lien). Une information manquante s'écrit `[À COMPLÉTER]`. Le produit s'appelle **Twake.ai**, même là où une source dit « Twake Workplace ».
3. **Médias** : jamais dans `public/`. Les images vivent à côté de leur page (`./01-etape.png`), sans métadonnées (`npm run check:images`). Chaque image a un texte alternatif qui décrit ce qu'elle montre et ce qui est encadré, et une légende en titre, rendue sous l'image : `![alt](./01-etape.png "Légende")`. Les captures d'écran sortent du studio (`npm run apercu`, `npm run tournage -- … --mode captures`), sur le compte de démo et ses données fictives, jamais faites à la main ; aucune donnée réelle à l'image. Les schémas de la présentation V7 se réutilisent tels quels (`src/assets/v7/<langue>/`, composant `Illustration.astro`).
4. **Vidéos** : frontmatter `videos` (`youtube`, `miniature`, `titre {fr, en}`). `youtube: A_COMPLETER` affiche « Bientôt disponible ». Jamais d'iframe ni de miniature YouTube : le composant `<Videos />` s'en charge.
5. **Accessibilité** : vrais titres, libellés exacts en gras, liens explicites.

## Où écrire

- Page module : `src/content/docs/<langue>/modules/<module>/index.mdx`.
- Page action : `src/content/docs/<langue>/modules/<module>/<action>/index.mdx`. Le modèle est `docs/modeles/page-action.mdx` ; l'exemple de référence, `src/content/docs/fr/modules/mail/message-absence/`.
- Guide : `src/content/docs/<langue>/guides/`. Interne : `avant-vente/`, `projets/`, `contribuer/`.
- Questions fréquentes : `src/content/docs/<langue>/faq/index.mdx` (`gabarit: faq`). Thème en `##`, question en `###`, réponse en deux ou trois phrases, puis un dernier paragraphe seul « Voir [page](/fr/…/). » (ou « Voir [A](…) et [B](…). ») qui devient le lien « Lire le guide ». Un bloc `<Interne>` se place après ce paragraphe ; une question entièrement interne s'écrit dans un bloc `<Interne>`. Le site en fait des accordéons avec filtre et pastilles de thèmes (`src/plugins/faq.mjs`).
- Traduction anglaise : même chemin sous `en/`, mêmes noms de fichiers. Sans traduction, la page française s'affiche avec un bandeau.

## Plan d'une page module

L'exemple de référence est `src/content/docs/fr/modules/mail/`. Dans l'ordre :

1. `<Videos />`, puis « L'essentiel » (`<Essentiel>`, une carte par point fort) ;
2. « Aperçu » : un paragraphe, puis `<Captures web={…} mobile={…} />` (captures du studio sur des données de démo : `npm run apercu` pour le web, ADB pour le mobile ; agrandissables au clic) ;
3. « Que voulez-vous faire ? » (`<ModuleActions />`), si le module a des pages action ;
4. des sections thématiques, chacune avec les faits de la source ;
5. « Technologies utilisées » (« Technologies used ») : composants, licences, liens officiels ;
6. éventuellement un bloc `<Interne>` (références, argumentaire).

## Style d'une page action

- Titre : verbe à l'infinitif + objet (« Activer un message d'absence »). Description : une phrase, le bénéfice.
- Ligne « **En bref** : menu › sous-menu · environ N minutes ».
- `<Steps>` : une étape = un geste, avec le libellé exact de l'interface en gras, puis sa capture.
- Un encadré « Bon à savoir » (`:::tip`) pour une astuce vérifiée.
- Vouvoiement, phrases courtes, pas de jargon technique.

## Vérifier avant la pull request

```bash
npm run check          # tests, images, astro check, test de fuite, build interne, liens
npm run dev -- --host 0.0.0.0     # relecture visuelle (version interne) ; npm run dev:public pour la publique
```

Commit en français, message clair. Une branche et une pull request par sujet (`gh pr create`), avec les captures relues ; GitHub relance les vérifications. Ne jamais publier le site (`scripts/deploy-k8s.sh`) ni pousser sur `main` : c'est le rôle du mainteneur, qui tient aussi le journal des nouveautés (`nouveautes/`) à chaque mise en ligne.
