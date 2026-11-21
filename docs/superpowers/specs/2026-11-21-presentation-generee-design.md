# Présentation générée depuis le site — conception

Date : 2026-11-21. Demande de Michel : le site Twake Academy devient la source de la présentation générale Twake.ai (aujourd'hui `Twake.ai - presentation generale FULL - FR V7.pptx` et sa version EN). La version interne permet de générer toute la présentation ou une partie, à partir des derniers contenus.

## Décisions de Michel (2026-11-21)

| Sujet | Décision |
|---|---|
| Livrable | Un `.pptx` modifiable, aux couleurs de la charte V7 |
| Fidélité | Gabarits de la charte remplis depuis les pages ; les schémas complexes restent des diapos dessinées à la main (« diapos fixes »), insérées telles quelles |
| Composition | Par parties, puis diapo par diapo (décocher, réordonner) ; langue FR ou EN |
| Audience | Publics : architecture et Twake IAM, déploiement et migration, couverture face à Microsoft 365, feuille de route 2027. Internes : références chiffrées, gouvernance d'OnlyOffice, exploitation et monitoring, webinaires, contacts |
| Contacts (diapo 2) | Annuaire interne versionné dans Git |
| Approche | Assemblage dans le navigateur à partir d'un gabarit `.pptx` ; site statique inchangé |

## Analyse de la V7 (rappel)

64 diapos, FR et EN alignées une à une, notes d'orateur sur chaque diapo, produites avec OnlyOffice. Huit parties : LINAGORA (5-9), Références (10-15), Twake Workplace (16-39), JMAP (40-44), Écosystème (45-50), Architecture (51-53), Déploiement et migration (54-60), Exploitation (61-63), plus couverture, contacts, sommaires et merci.

Mises en page récurrentes : en-tête (logo produit à gauche, logo LINAGORA à droite, titre, sous-titre), grille de cartes (icône, titre, texte), page module (texte, captures ordinateur et mobile, 3-4 cartes), deux colonnes, chiffres clés, bandeau rouge de conclusion. Une dizaine de diapos sont des schémas sur mesure : couverture M365 (18), feuille de route (39), JMAP (41-43), architecture (52), Twake IAM (53), phasage et migrations (54-59).

Incohérences à corriger à la reprise :

- diapo 17 : titre « Dix modules », douze modules listés (le sommaire dit aussi « 10 modules ») ;
- sommaire : numéros décalés d'environ 4 (Mail annoncé en 18, réellement en 22) ; partie 07 avant 06 ;
- notes de la diapo 21 (Space) : copie de celles de Visio ;
- notes de la diapo 33 : « Scribe, e-Mind, Dactylo » ; la diapo montre Scribe, Assistant, Transcript, n8n ;
- diapo 29 : Docs « disponible au 1er trimestre 2026 » (date passée) ; diapo 15 : webinaire du 17 novembre 2026 (passé) ;
- « Twake.AI » et « Twake.ai » mélangés ; diapo 22 : « abscence » ;
- les notes de la V7 anglaise sont en français : les pages anglaises portent leur traduction.

Les points à trancher sur le fond (bonne liste d'outils IA, statut de Docs) sont marqués `[À COMPLÉTER]` et posés à Michel, jamais devinés.

## 1. Arborescence et contenus

### Arborescence cible

| Section | Pages | Diapos V7 | Audience |
|---|---|---|---|
| Accueil, **Pourquoi Twake** | pour qui (résilience, autonomie, souveraineté), enjeux, ce qui distingue Twake | 11, 19, 20 | public (noms de clients de la diapo 11 : interne) |
| Modules (existant) | + **Signature**, + **Contacts** ; Pass ; Webinar sous Visio ; MCP sous IA ; page **Plateforme** (applications mobiles, tableau de bord) | 17, 21-36 | public |
| Administration (existant) | droits et rôles ; messagerie | 37-38 | public |
| **Technologie** | JMAP ; architecture ; Twake IAM | 41-44, 52-53 | public |
| **Écosystème** | LaSuite ; Open Buro ; OnlyOffice | 46-49 | public |
| **Déployer Twake** | phasage ; planning type ; migration en bloc, par vagues ; prérequis ; couverture face à M365 | 18, 54-60 | public |
| Nouveautés (existant) | + feuille de route 2027 | 39 | public |
| **LINAGORA** | valeurs ; activités ; offre IA ; produits | 5-9 | public |
| Interne | avant-vente : références, **contacts**, webinaires ; gouvernance d'OnlyOffice ; exploitation et monitoring | 2, 12-15, 50, 62-63 | interne |

Le découpage fin (JMAP en une page ou quatre, place de Pass) se décide à l'écriture, au plus simple : une page par sujet que l'on cherche, une section `##` par diapo sinon.

### Source

L'extraction texte de la V7 (FR et EN, notes comprises) remplace `docs/sources/presentation-twake.md` comme source (`docs/sources/presentation-twake-v7.{fr,en}.md`), **sans** les coordonnées de la diapo 2, qui vont seulement dans l'annuaire. Les `.pptx` restent hors du dépôt (`temp/` ignoré par Git). Règle inchangée : rien n'est inventé, une information manquante s'écrit `[À COMPLÉTER]`.

## 2. Modèle de contenu

### Diapos portées par les pages

Champ facultatif `diapos:` dans le frontmatter, ajouté au schéma de `src/content.config.ts`. La page FR porte le texte FR, la page EN le texte EN.

```yaml
diapos:
  - id: mail                   # unique dans la page
    gabarit: module            # voir la liste des gabarits
    titre: L’email à l’ère du cloud et de l’IA
    sous_titre: Twake Mail, la première messagerie universelle basée sur JMAP
    texte: |-                  # un paragraphe par ligne ; ou `points:` (liste à puces), un seul des deux
      Twake Mail est construit sur le serveur Apache James…
    images: [./diapo-mobile.png, ./diapo-web.png]
    legendes: [Application mobile, Client web]
    cartes:                    # 3 ou 4 : le gabarit module-3 ou module-4
      - { icone: feuille, titre: Innovation et frugalité, texte: "JMAP, protocole sans état…" }
    encart: { titre: B2C, valeur: "60 000+", texte: utilisateurs }   # facultatif, avec 4 cartes
    notes: Twake Mail : messagerie universelle JMAP, construite sur Apache James.
  - id: iam-schema
    gabarit: fixe
    fichier: ./iam.pptx        # une diapo, dessinée sur le masque du gabarit ; ./iam.pptx dans la page EN pour l'anglais
    notes: …                   # facultatif : sinon, les notes du fichier
```

La couverture a `surtitre`, `titre`, `accent` (seconde ligne du titre, en rouge) et `texte`. Schéma (zod) dans `src/lib/presentation/schema.mjs`, chaque champ texte ayant une longueur maximale (`LIMITES` : titre 70, sous-titre 120, texte de carte 150, texte de module 450…) : un dépassement fait échouer `npm run check`, puisqu'un `.pptx` ne mesure pas son texte et déborderait sans prévenir.

Les chemins d'images et de fichiers sont des **chaînes**, pas des `image()` d'Astro : elles ne sont résolues que par le build interne, ce qui évite de les copier dans le build public.

### Plan

`presentation/plan.yml` fixe l'ordre, indépendant du menu du site :

```yaml
couverture: accueil#couverture
parties:
  - id: linagora
    titre: { fr: LINAGORA, en: LINAGORA }
    sous_titre: { fr: Éditeur, expertise open source et capacité d’accompagnement, en: … }
    diapos: [linagora#savoir-faire, linagora/activites#activites, linagora/ia#offre-ia, linagora/produits#produits]
  - id: workplace
    …
fin: [avant-vente/contacts#contacts, accueil#merci]
```

Une référence `chemin-de-page#id` désigne une diapo ; le chemin est celui de la page sous `src/content/docs/<langue>/` (`index` pour l'accueil). Les intercalaires sont générés depuis `titre`, `sous_titre` et `photo` de la partie, numérotés dans l'ordre de la présentation générée (01, 02…) ; la photo est facultative (sans photo, son cadre est retiré). Le sommaire est généré depuis la liste des parties et des titres de diapos. Une diapo absente du plan n'apparaît pas dans la présentation.

### Sécurité

- Une diapo a l'audience de sa page ; pas d'audience par diapo. Une diapo interne vit dans une page interne.
- Le build public n'utilise jamais `diapos:` ; le loader d'audience retire en plus le champ des entrées du build public (défense en profondeur).
- Images de diapos, diapos fixes, gabarit, manifeste et annuaire ne sont émis que par le build interne. `scripts/check-leaks.mjs` vérifie leur absence dans `dist/public/` (noms de fichiers, chaînes repères de l'annuaire, extension `.pptx`).

### Annuaire

Page interne `src/content/docs/fr/avant-vente/contacts/index.mdx` (et EN) : champ `contacts:` (nom, fonction FR/EN, e-mail, téléphone, ordre), affiché en tableau dans la page et utilisé par le gabarit `contacts`. Le texte d'accroche de la diapo 2 est la diapo `contacts` de cette page.

## 3. Gabarits

`presentation/gabarits.pptx`, construit à partir des diapos de la V7 (mise en forme exacte conservée, texte remplacé par des repères `{{…}}`), retouchable dans OnlyOffice sans toucher au code.

| Gabarit | Repères | Variantes |
|---|---|---|
| `couverture` | titre, sous_titre, texte, 4 piliers | — |
| `sommaire` | parties (numéro, titre, sous-titre), diapos (titre, page) | 1 ou 2 diapos selon la longueur |
| `intercalaire` | numéro, titre, sous_titre | — |
| `cartes` | titre, sous_titre, texte, cartes[n].icone/titre/texte, bandeau | 3, 4, 6, 12 cartes |
| `module` | logo, titre, sous_titre, texte, 2 images, cartes (3 ou 4), bandeau | 3 ou 4 cartes |
| `deux-colonnes` | titre, sous_titre, gauche, droite, image | — |
| `chiffres` | titre, sous_titre, texte, chiffres[3], bandeau | — |
| `contacts` | titre, texte, 1 à 4 contacts | 1 à 4 |
| `merci` | titre, texte | — |

Conventions du gabarit : `{{chemin}}` dans un texte (seul dans son paragraphe, il duplique le paragraphe par ligne) ; forme ou image nommée `si:<chemin>`, retirée quand la valeur manque ; image nommée `{{chemin}}`, remplacée et ajustée à son cadre sans déformation. Les textes fixes par langue (devise, piliers de la couverture) viennent de `presentation/textes.yml` (repères `{{t.…}}`). Le numéro de page reste le champ automatique de la V7. Les notes d'orateur sont générées depuis le champ `notes` (ou reprises de la diapo fixe).

Le gabarit choisit la variante d'après le nombre d'éléments ; au-delà de la plus grande variante, `npm run check` échoue. Les icônes de la V7 sont extraites dans `presentation/icones/` et désignées par leur nom ; les logos produit découlent du champ `module` de la page (logo Twake.ai sinon).

Les diapos fixes sont créées dans OnlyOffice à partir d'une copie de `gabarits.pptx` (même masque, même thème), une diapo par fichier, à côté de leur page.

## 4. Générateur

`src/lib/presentation/` : module JavaScript pur (ni DOM ni Node), dépendance JSZip intégrée au bundle (pas de CDN).

```js
genererPresentation({ gabarits, diapos, langue, meta }) → Uint8Array  // .pptx
```

- `gabarits` : contenu de `gabarits.pptx` ; `diapos` : liste ordonnée et résolue (gabarit, champs, images en octets, ou fichier fixe en octets) ; `meta` : date, commit du site, langue.
- Diapo à gabarit : copie de la diapo-gabarit et de ses relations, remplacement des repères (texte échappé XML, sauts de ligne en paragraphes), suppression des groupes de formes inutilisés (cartes en trop), remplacement des images (nouveaux médias, relations mises à jour), notes d'orateur.
- Diapo fixe : copie de la diapo, de ses relations et de ses médias, rattachée au masque du gabarit.
- Assemblage : renumérotation, `presentation.xml`, `[Content_Types].xml`, `docProps/app.xml` (nombre de diapos), `docProps/core.xml` (titre, date, commit) ; sommaire avec liens internes vers les diapos.
- Erreurs : repère restant, gabarit ou icône inconnus, image introuvable → exception explicite (nom de la page et de la diapo).

Résolution (`src/lib/presentation/manifeste.mjs`) : lit `plan.yml` et la collection `docs` du build interne, produit pour chaque langue la liste des parties et des diapos (champs, URL des images et fichiers fixes, repli FR signalé quand la page EN manque).

## 5. Build et commandes

- Endpoints Astro, actifs seulement dans le build interne (même principe que `src/pages/robots.txt.ts`) : `presentation/manifeste.{fr,en}.json`, `presentation/gabarits.pptx`, fichiers fixes et images de diapos, et la présentation complète `presentation/twake-ai-{fr,en}.pptx` générée au build.
- `npm run presentation -- --langue fr|en [--parties linagora,workplace] [--sortie <fichier>]` : génère en Node à partir du build interne.
- `npm run check` : validation du schéma `diapos:` (longueurs, gabarits, icônes), du plan (références existantes), génération complète FR et EN puis relecture (archive valide, nombre de diapos attendu, aucun `{{`), test de fuite étendu. Une diapo fixe sans version EN est signalée, sans échec.

## 6. Page de composition

`src/content/docs/fr/avant-vente/presentation/index.mdx` (interne, et EN), composant `ComposerPresentation.astro` avec un script client :

1. langue de la présentation (FR, EN), indépendante de celle du site ;
2. parties dans l'ordre du plan, cases à cocher ; une partie dépliée liste ses diapos (titre, gabarit, case, boutons ▲▼ pour réordonner), avec un repère « en français » quand la version EN manque ;
3. contacts : jusqu'à 4 cases, depuis l'annuaire ;
4. bouton **Générer** : charge le manifeste, le gabarit et les fichiers nécessaires, appelle `genererPresentation`, télécharge `Twake.ai - presentation - FR - AAAA-MM-JJ.pptx` ;
5. liens vers les présentations complètes FR et EN.

La sélection est gardée dans `localStorage` (try/catch, la page marche sans). Accessibilité : vrais `<button>` et `<input>`, cibles de 44 px, navigation clavier, état annoncé (`aria-live`) pendant la génération. Pas de vignettes de diapos dans cette version.

## 7. Documentation des contributeurs

Demande de Michel (2026-11-21) : la page interne « Contribuer » s'enrichit avec la présentation.

- `src/content/docs/{fr,en}/contribuer/index.mdx` : nouvelle section « Ajouter une page à la présentation » : champ `diapos:` et choix du gabarit, longueurs maximales, images, diapos fixes (créées dans OnlyOffice à partir d'une copie du gabarit, une version FR et une EN), inscription dans `presentation/plan.yml`, vérification avec `npm run check` et `npm run presentation`, puis relecture du `.pptx`. Lien vers la page de composition ; le workflow et le rôle du responsable éditorial mentionnent la relecture des diapos.
- Téléchargements de la page : modèle de page complété d'un exemple `diapos:`, copie vierge de `gabarits.pptx` pour dessiner une diapo fixe.
- Skill `.claude/skills/twake-academy-page/SKILL.md` : règles des diapos (gabarits, longueurs, audience héritée de la page, plan, rien d'inventé).

## 8. Phasage

1. **Moteur et pilote** : `gabarits.pptx` (gabarits couverture, intercalaire, module à 3 ou 4 cartes ; le gabarit `cartes` passe à l'étape 2), générateur, `npm run presentation`, tests ; cinq diapos pilotes (couverture, intercalaire, Mail, Drive, Twake IAM en diapo fixe) comparées visuellement à la V7 par Michel.
2. **Arborescence et contenus** : extraction V7 dans `docs/sources/`, nouvelles pages publiques et internes avec leurs `diapos:` FR et EN, gabarits restants, diapos fixes, plan complet, incohérences corrigées ou signalées.
3. **Composition, annuaire et contributeurs** : page de composition, annuaire, présentations complètes au build, page « Contribuer » et skill mis à jour (section 7).

Chaque étape : `npm run check` vert, commit, publication par `scripts/deploy-k8s.sh` après accord.

## Critères de réussite

- La présentation complète générée reprend le contenu des 64 diapos de la V7, à jour, sans les incohérences relevées, fidèle à la charte (validé à l'œil par Michel au pilote, puis à la fin).
- Le `.pptx` s'ouvre sans réparation dans OnlyOffice et PowerPoint ; le texte, les cartes et les notes y sont modifiables.
- Un collaborateur compose une présentation partielle en moins d'une minute.
- Le build public ne contient ni diapo, ni gabarit, ni annuaire, ni page de composition (test de fuite).

## Hors périmètre

Rédaction ou résumé automatique par IA ; vignettes des diapos ; export PDF ; génération côté serveur ; réimport d'un `.pptx` modifié vers le site.
