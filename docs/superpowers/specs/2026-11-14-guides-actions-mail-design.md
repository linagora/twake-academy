# Guides par action, avec captures et vidéos : pilote Mail

Date : 2026-11-14. Statut : à relire par Michel.

## 1. Objectif

Produire le contenu des fonctionnalités de Twake Workplace sous forme de **guides par action** (« Activer un message d'absence », « Déléguer sa boîte »…), illustrés de **captures d'écran** et d'une **vidéo de démonstration**, en français et en anglais.

On commence par un **pilote complet sur une seule action** : Mail › « Activer un message d'absence ». Le pilote valide toute la chaîne (connexion, tournage, montage, voix, page, traduction). Les cinq autres actions de Mail (prise en main, délégation, signatures multiples, règles de tri, boîte partagée) suivent ensuite avec la même chaîne, une fois chacune vérifiée dans l'interface.

**Le pilote est réussi quand** :

- la page FR et sa traduction EN sont publiées dans les deux builds et passent `npm run check` ;
- les captures et les vidéos FR et EN sont validées par Michel, sans aucune donnée réelle hors de son nom et de son avatar ;
- relancer le scénario refait captures et vidéos à l'identique ;
- le compte de Michel est dans son état d'origine après chaque tournage, message d'absence désactivé.

## 2. Décisions prises pendant le cadrage

| Sujet | Décision |
|---|---|
| Compte filmé | Le compte réel `mmaudet@linagora.com` (toutes les apps, IA comprise). Données de démo créées dans ce compte via les MCP Twake ([mcp-twake-ai](https://github.com/linagora/mcp-twake-ai)) |
| Données réelles | Vue réelle quand une vue sûre existe (paramètres, dossier de démo, rédaction) ; écran reconstruit en HTML avec des données fictives quand la vue réelle exposerait trop. Décidé écran par écran |
| Identité à l'écran | Le vrai nom et l'avatar de Michel restent visibles |
| Vidéo | Enregistrement d'écran réel, habillé avec HyperFrames, sans voix par défaut ; voix de synthèse en option via Gradium (voix de Michel clonée en FR, voix synthétique en EN) |
| Organisation du site | Une action = un dossier dans le module, avec `index.mdx` et ses captures |
| Version anglaise | Second tournage du même scénario avec l'interface Twake en anglais : langue du navigateur d'abord ; sinon réglage du compte, remis en français ensuite |
| Production | Scénarios écrits et rejoués par script, rangés dans `studio/` |
| Accès au navigateur | Chromium sur le VPS dans un écran virtuel ; Michel s'y connecte une fois par VNC à travers un tunnel SSH ; la session reste dans un profil dédié |
| YouTube | Michel téléverse sur la chaîne ; il transmet les identifiants des vidéos |

## 3. Organisation dans le dépôt

```
studio/                                chaîne de production, hors du site
  package.json                         dépendances propres : Playwright, HyperFrames, client Gradium
  README.md                            commandes et prérequis
  scenarios/mail/message-absence.yml   le scénario du pilote
  lib/                                 navigateur, tournage, curseur, masquage, montage, voix, sous-titres
  compositions/                        gabarits HyperFrames (ouverture, titres d'étape, fin)
  out/                                 rushs, audio, rendus (ignoré par Git)
src/content/docs/fr/modules/mail/message-absence/
  index.mdx
  01-….png …                           captures finales publiées
src/content/docs/en/modules/mail/message-absence/
  index.mdx
  01-….png …                           captures de l'interface en anglais
```

- `studio/` n'entre dans aucun build et a son propre `package.json` : l'installation du site et la CI ne téléchargent ni Chromium ni HyperFrames.
- **Versionnés** : scénarios, gabarits, code, captures finales. **Non versionnés** : rushs, audio, MP4 (publiés sur YouTube).
- **Secrets**, hors du dépôt, dans `~/.config/twake-academy-studio/` (700) : profil Chromium avec la session, mot de passe VNC, clé API Gradium, identifiants de voix.

## 4. Gabarit d'une page action

```mdx
---
title: Activer un message d'absence
description: Prévenir automatiquement vos correspondants pendant vos absences.
audience: public
sidebar: { order: 5 }
videos:
  - youtube: A_COMPLETER
    titre: { fr: "Activer un message d’absence", en: "Turn on an out-of-office message" }
---

import Videos from '…/components/Videos.astro';
import { Steps } from '@astrojs/starlight/components';

<Videos />

**En bref** : chemin dans l'interface, durée, prérequis.

<Steps>

1. Étape, avec le libellé exact de l'interface.

   ![Description de ce que montre la capture](./01-….png)

</Steps>

:::tip[Bon à savoir]
…
:::
```

- Une page action ne porte **pas** le champ `module` : ce champ désigne la page du module (grille des modules, menu). Le module d'une page action se déduit de son dossier `modules/<module>/`, et la vidéothèque s'en sert pour la couleur et le nom du produit.
- Les étapes reprennent **mot pour mot** les libellés relevés dans l'interface. Une information introuvable s'écrit `[À COMPLÉTER]` (règle 4 de CLAUDE.md).
- Chaque capture est recadrée sur la zone utile, avec la cible encadrée en rouge Twake, et porte un `alt` descriptif. Astro les optimise (WebP, plusieurs tailles).
- **Grille « Que voulez-vous faire ? »** sur la page Mail : générée depuis les pages du dossier du module (titre, description), sans liste à maintenir. Le nouveau composant se branche sur le module courant.
- La vidéo d'une action quitte la liste `videos` de la page Mail pour sa page action. La vidéothèque la reprend sans changement (`allVideos` parcourt toutes les pages). La page Mail garde la prise en main et les vidéos pas encore tournées.
- La page EN est une traduction : même chemin sous `en/`, ses propres captures, sa propre entrée `videos` avec l'identifiant de la vidéo anglaise. Le site gère déjà ce cas, aucune modification du schéma n'est nécessaire.

## 5. Tournage

**Applications filmées.** Les adresses des applications de Michel sont fixées ; pour Mail, c'est la version TypeScript `https://mail-ng.linagora.com/` (application web à DOM), et non l'ancien client Flutter `mail.linagora.com`, rendu dans un canvas sans DOM à cibler. Les cibles se résolvent par rôle et libellé accessible ; un rectangle fixe sert de repli pour un élément sans libellé.

**Navigateur.** Xvfb (1920×1080) et un serveur VNC lié à `localhost` uniquement, protégé par mot de passe. Chromium est piloté par Playwright (`launchPersistentContext`) en mode application plein écran, sans barre d'adresse.

- `npm run login` (dans `studio/`) démarre l'ensemble et affiche la commande de tunnel `ssh -L 5901:localhost:5901 …` ; Michel ouvre `vnc://localhost:5901` (Partage d'écran macOS), se connecte au SSO, puis referme.
- Une session expirée se détecte avant de tourner (redirection vers le SSO) : le script s'arrête et demande une nouvelle connexion.

**Scénario.** Fichier YAML, une liste d'étapes. Chaque étape porte :

- une action (`cliquer`, `saisir`, `attendre`, `capturer`) ;
- une cible désignée par **rôle et libellé accessible, en FR et en EN** (par exemple `role: button, name: { fr: "Enregistrer", en: "Save" }`), jamais par sélecteur CSS ;
- un titre d'étape FR/EN, le texte de voix off FR/EN, une durée minimale ;
- l'indication `capture: true` et la zone à recadrer ;
- une section `remise-en-etat` exécutée à la fin, y compris en cas d'échec (bloc `finally`).

**Deux passages.** Les captures et le film sont deux passages distincts du même scénario : l'encadré rouge des captures n'apparaît pas dans la vidéo, et le film n'est pas ralenti par les captures.

**Enregistrement.** ffmpeg filme l'écran virtuel (x11grab, 30 i/s). Un curseur dessiné dans la page se déplace en douceur et affiche une onde au clic, parce que les déplacements de souris de Playwright sont instantanés. Le script note l'horodatage et la position de chaque cible dans un fichier `repères.json`, que le montage utilise pour les zooms et les titres. `--repetition` joue le scénario sans filmer, pour la mise au point.

**Sécurité sur le compte réel.**

- Aucun scénario n'envoie de mail à une autre adresse que celle de Michel.
- Message d'absence : période réglée dans le futur si l'écran propose des dates (sinon, activation la plus courte possible, validée avec Michel), désactivation à la fin, vérification de l'état après coup ; la remise en état tourne même si le tournage plante.
- Avant le premier tournage, l'écran est exploré en lecture seule et la liste des modifications prévues est montrée à Michel.

## 6. Montage, voix, sous-titres

Ordre par langue : **voix → tournage → montage**.

1. **Voix (option).** Gradium synthétise le texte de chaque étape (API TTS, identifiant de voix). La durée de chaque étape au tournage est au moins celle de son clip : image et voix restent synchronisées sans retouche. Sans voix, chaque étape a une durée fixe.
2. **Tournage**, avec l'interface dans la langue visée.
3. **Montage HyperFrames** :
   - ouverture d'environ 3 s : logo Twake Academy, couleur du module, titre de l'action, selon `docs/DESIGN.md` ;
   - corps : l'enregistrement, zooms et déplacements doux vers la cible de chaque étape, titre d'étape en bas d'écran ;
   - fin d'environ 3 s : adresse de la page sur Twake Academy ;
   - pas de musique.
4. **Sorties** dans `studio/out/<module>/<action>/<langue>/` : MP4 1080p, sous-titres `.vtt` calés sur les étapes, miniature PNG.

**Voix de Michel.** Michel enregistre un échantillon ; le clone est créé depuis le studio Gradium si l'API ne le permet pas. Pour l'anglais, on compare pendant les tests le clone parlant anglais et une voix Gradium. Clonage instantané d'abord (environ 10 s d'audio) ; clonage « Pro » seulement si la qualité ne suffit pas.

**Publication.** Michel téléverse la vidéo et ses sous-titres sur la chaîne YouTube, puis transmet l'identifiant ; il est reporté dans le frontmatter de la page de la langue concernée.

## 7. Confidentialité et contrôles

- **Masquage avant de filmer** : un calque injecté au-dessus de la page floute (`backdrop-filter`) les zones déclarées dans le scénario, repérées par rôle et libellé ou par un rectangle fixe, et recalculées à chaque étape : liste des dossiers, compteurs de non-lus, aperçus de mails hors du dossier « Academy – démo ». Rien de réel n'est filmé, plutôt qu'un floutage après coup.
- **Relecture** : chaque capture, et une image toutes les 2 secondes de chaque vidéo, est regardée avant de la proposer ; tout ce qui ressemble à une donnée réelle est signalé.
- **Validation de Michel** avant tout commit de captures et tout téléversement.
- **Écrans reconstruits** : HTML aux styles de Twake, données fictives, rendus par HyperFrames ou capturés comme une vraie page ; décidés écran par écran.
- **Contrôle automatique** ajouté : les images publiées dans `src/content/docs/` ne contiennent pas de métadonnées EXIF. `npm run check` (fuite, liens, `astro check`) reste obligatoire.

## 8. Prérequis et ordre du pilote

1. Installer HyperFrames (plugin Claude Code et CLI), Xvfb et un serveur VNC sur le VPS ; ffmpeg est déjà présent.
2. `mcp-twake-ai` : reporté après le pilote, qui n'utilise aucune donnée de démo (le message d'absence se règle dans les paramètres).
3. Connexion de Michel via VNC.
4. Exploration en lecture seule de l'écran « message d'absence », en FR et en EN ; relevé des libellés ; liste des modifications prévues, validée par Michel.
5. Scénario, répétition, puis captures ; page FR ; validation.
6. Vidéo FR sans voix ; validation.
7. Clé Gradium et échantillon de voix ; voix FR puis EN ; vidéos avec voix ; validation.
8. Tournage EN, page EN, vidéo EN.
9. Téléversement par Michel, report des identifiants, `npm run check`, déploiement des aperçus.

**Point ouvert, sans effet sur le pilote** : le compte Google propriétaire de la chaîne @twakeworkplace est à retrouver ; il faut au minimum le rôle Éditeur pour téléverser.

## 9. Hors périmètre du pilote

- Les cinq autres actions de Mail et les autres modules.
- La création de mails reçus fictifs (le MCP Mail ne le permet pas ; à étudier pour les actions qui en ont besoin, par exemple par import JMAP).
- Le téléversement automatique sur YouTube.
- La publication sur PeerTube (champ `peertube` réservé).
