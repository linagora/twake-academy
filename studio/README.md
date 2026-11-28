# Studio Twake Academy

Chaîne de production des captures et vidéos des pages action (voir `docs/superpowers/specs/2026-11-14-guides-actions-mail-design.md`). Elle rejoue un scénario sur un vrai compte Twake, dans un Chromium affiché sur un écran virtuel, puis monte la vidéo avec HyperFrames. Hors des builds du site.

Les scénarios existants ont été tournés avec le compte de Michel. Le compte de démo dédié à Twake Academy, sans aucune donnée réelle, se pilote avec `STUDIO_COMPTE=demo` (voir « Compte de démo »). Guide complet : page « Contribuer » de la version interne du site (`src/content/docs/fr/contribuer/`).

## Prérequis

- Linux (testé sur Ubuntu 24.04) ; Node.js ≥ 22, `npm install` dans `studio/` (Playwright, sharp, yaml, GSAP, HyperFrames), puis `npx playwright install chromium`.
- Paquets système : `xvfb`, `x11vnc`, `xauth`, `xdotool`, `ffmpeg` (avec `ffprobe`).
- Quelques Go d'espace disque libre pour les rendus (le CLI HyperFrames refuse sous ~1 Go).

## Secrets

Tout vit hors du dépôt, dans `~/.config/twake-academy-studio/` (dossier `700`, fichiers `600`) :

| Fichier | Contenu |
|---|---|
| `chromium-profile/` | profil du navigateur du studio (session Twake) |
| `session-cookies.json` | cookies de session du SSO, que Chromium efface à la fermeture |
| `chromium-profile-demo/`, `session-cookies-demo.json` | les mêmes, pour le compte de démo |
| `compte-demo.json` | identifiants du compte de démo (`identifiant`, `mot_de_passe`), pour sa reconnexion automatique |
| `vnc.password` | mot de passe VNC, lu par x11vnc (`-passwdfile`), jamais passé en argument |
| `Xauthority-<n>` | cookie d'accès à l'écran virtuel |
| `gradium-api-key` | clé de l'API Gradium (`npm run secrets`) |
| `voices.json` | identifiants des voix, par langue (`fr`, `en`) (`npm run secrets`) ; en anglais, la voix Garrett du catalogue Gradium |
| `youtube-client.json` | client OAuth « application de bureau » du projet Google Cloud de Michel (YouTube Data API v3) |
| `youtube-token.json` | jeton de rafraîchissement de la chaîne @twakeai (`npm run youtube -- login`) |

Rien de ce dossier ne s'affiche ni ne se commite. Le jeton JMAP utilisé par la remise en état reste en mémoire.

La clé Gradium et les voix sont partagées dans OpenBao (`https://obao.linagora.com`, namespace `twakeacademy/demos`, secret `twake-academy/studio`). `npm run secrets` les copie dans ce dossier avec le jeton OpenBao de la personne : variable `BAO_TOKEN` (copiée depuis l'interface web d'OpenBao, connexion OIDC), sinon `~/.vault-token` (`bao login -method=oidc`).

## Commandes

Toutes depuis `studio/`.

| Commande | Rôle |
|---|---|
| `npm run secrets` | Copie la clé Gradium et les voix depuis OpenBao (voir Secrets) |
| `npm run login` | Ouvre le navigateur sur l'écran virtuel, accessible en VNC, pour se connecter au SSO. Compte de démo : connexion par script, sans VNC (voir « Compte de démo ») |
| `npm run explorer -- <url> --langue fr [--clic "role:Nom"]… [--sortie nom]` | Lecture seule : capture et arbre d'accessibilité après chaque clic, dans `out/exploration/` |
| `npm run apercu -- <module> --langue fr\|en [--vue fichier.png]… [--sortie dossier]` | Aperçus produit de la page module et de sa diapo (`apercus/<module>.yml`), dont les captures de la section « Fonctionnalités » (`fonction-*.png`) : captures plein écran ou recadrées (`zone`), sans cadre ni flou, enregistrées à côté de la page (ou dans `--sortie`, pour un essai). Les données réelles sont retirées de l'affichage (`retirer`, commun ou propre à une vue, sélecteurs CSS, texte ou `{ fr, en }` ; `style` pour vider un champ qui contient un jeton) et la vue montre des données de démo. Gestes : `cliquer` (`force` si un calque recouvre la cible), `attendre`, `survoler`, `saisir` (champ de recherche seulement), `touche` ; cible par rôle, texte ou `css`. Chaque vue part d'une page neuve. Lecture seule ; langue du compte remise en français à la fin |
| `npm run tournage -- <module/action> --langue fr\|en --mode repetition\|captures\|film [--voix]` | Joue le scénario : répétition, captures (dans le dossier de la page) ou film (`out/<module>/<action>/<langue>/rush.mp4` et `reperes.json`) |
| `npm run voix -- generer <module/action> --langue fr\|en` | Synthétise les phrases du scénario (`voix/`, `voix.json` avec les durées) |
| `npm run voix -- essai --langue fr --texte "…"` · `definir --langue en --voix <id>` · `cloner <wav> --langue fr` | Essai d'une voix, choix ou clonage |
| `npm run youtube -- login` · `chaine` · `videos` · `playlist <module> --langue fr\|en` · `publier <module/action> --langue fr\|en --video <id>` · `visibilite --video <id> --visibilite private` | Chaîne YouTube @twakeai par l'API : connexion (adresse à ouvrir, puis `--retour "<adresse copiée>"`), vérification, liste des vidéos, et pour une vidéo téléversée à la main : titre, description, langue, sous-titres, miniature et playlist du module (« Twake Mail — Tutoriels » / « Tutorials »). Les envois de vidéos par l'API restent privés tant que le projet Google n'est pas audité ; `visibilite` ne change que la visibilité (50 unités de quota) |
| `npm run montage -- <module/action> --langue fr\|en [--voix] [--brouillon]` | Monte la vidéo, ses sous-titres et sa miniature, nommés `twake-<module>-<action>-<langue>` (`.mp4`, `.vtt`, `.png`) |
| `npm run animation -- <module/action> --langue fr\|en [--brouillon]` | Vidéo sans tournage (scénario avec `animation: <module>/<action>`, sans `url` ni geste) : rend la scène HyperFrames `animations/<module>/<action>/index.html` en `rush.mp4`, chaque étape durant sa voix (`voix.json`) plus 0,6 s, et écrit ses repères ; puis `npm run montage` comme pour un film. Le modèle reçoit `{{LANGUE}}`, `{{DUREE}}` et `{{ETAPES}}` (début et fin de chaque étape) ; ses textes existent en deux langues (`lang`) ; `site.json` y copie des images du site. Une étape à `plans: [{ film, etape }]` montre à la place de la scène des étapes de films déjà tournés (leur `rush.mp4`, dans la langue de la vidéo), accélérées ensemble ou prolongées pour durer sa voix, chacune avec son zoom (vidéo qui assemble les films, comme `presentation/generale`). Options : `service` (nom en grand dans l'ouverture, à la place du module), `numeros: false` (titres sans numéro), `bulle: false` sur une étape (carton sans titre) |
| `npm run enregistrement -- <module/action> --langue fr\|en` | Vidéo tirée d'un enregistrement d'écran fait hors du studio (scénario avec `enregistrement: { fichier, cadre, masques }`, fichier posé dans `out/<module>/<action>/<langue>/`, jamais commité) : garde la zone `cadre`, peint les `masques` (rectangles, de la seconde `de` à la seconde `a`, ou tout du long), et pour chaque étape montre un passage (`source: [début, fin]`, accéléré ou prolongé selon sa voix) ou une image (`fige`) ; `efface: true` fait disparaître le texte gris clair (raisonnement d'un agent IA) ; `cible: { rect }` guide le zoom. Écrit `rush.mp4` et ses repères ; puis `npm run montage`. Relever les zones sensibles par OCR (tesseract) avant, et relire chaque image du rush après |
| `npm run donnees -- importer\|retirer <nom> --langue fr\|en` | Données de démo (`donnees/<nom>.yml`) : par exemple `mail-boite-demo`, un dossier de mails fictifs importés par JMAP, sans aucun envoi. Le retrait vérifie que le dossier ne contient que des mails de démo |
| `npm test` · `npm run test:integration` | Tests unitaires · tests avec écran virtuel et navigateur |

Codes de sortie de `tournage` : `0` succès ; `1` échec (la remise en état a été faite) ; **`2` remise en état échouée, ou langue du compte non remise : vérifier le compte à la main** ; `3` session expirée (relancer `npm run login` ; compte de démo : la reconnexion automatique a échoué).

### Se connecter (`npm run login`)

1. Si le studio tourne sur une autre machine : `ssh -N -L 5901:localhost:5901 <user>@<machine>`, dans un onglet à part.
2. Mot de passe VNC : `cat ~/.config/twake-academy-studio/vnc.password` sur la machine du studio.
3. Client VNC sur `localhost:5901` (sur Mac : ⌘K dans le Finder, `vnc://localhost:5901`), se connecter au SSO, ouvrir une fois chaque application.
4. Entrée dans le terminal du studio (ou `kill -TERM`) : la session est enregistrée. Elle dure ce que le SSO accorde ; le tournage s'arrête sur « Session expirée » quand il faut recommencer.

## Compte de démo

Compte Twake dédié à Twake Academy (donné par Michel le 2026-11-28), sans second facteur et sans aucune donnée réelle : on peut y changer la langue ou créer des données sans toucher au compte de Michel. Ses identifiants sont dans `compte-demo.json` (voir Secrets), jamais affichés ni commités.

```bash
cd studio
STUDIO_COMPTE=demo flock ~/.cache/twake-academy-studio-demo.lock npm run apercu -- agenda --vue apercu-web.png --langue fr --sortie /tmp/essai
```

- **Choix du compte** : `STUDIO_COMPTE=michel|demo`, `michel` par défaut (rien ne change sans la variable). Toute autre valeur arrête la commande. Le compte choisit le profil Chromium, la session, l'écran virtuel (`:99` pour Michel, `:98` pour le compte de démo ; `STUDIO_DISPLAY` reste prioritaire), le port VNC (5901, 5903) et l'instance Twake (`mmaudet`, `twakeacademy`). Réglages dans `lib/compte.mjs`.
- **Verrou** : une commande à la fois par compte, sous `flock ~/.cache/twake-academy-studio.lock` (Michel) ou `flock ~/.cache/twake-academy-studio-demo.lock` (démo). Les deux comptes tournent en même temps, chacun sur son écran.
- **Reconnexion automatique** : quand une page tombe sur le formulaire du SSO (`sso.linagora.com`), le studio le remplit avec `compte-demo.json`, confirme la page « Continue to your account » de Synapse (Twake Chat), puis enregistre la session. Le code de sortie 3 ne reste que si cette reconnexion échoue (mot de passe changé, second facteur ajouté…). Aucun VNC.
- **`STUDIO_COMPTE=demo npm run login`** : se connecte par script, ouvre chaque application une fois et dit lesquelles s'ouvrent ; clique aussi la connexion propre à Docs, Grist et BigBlueButton et accepte, la première fois, le consentement du SSO (« L'application voudrait : … »). Grist ne garde pas sa session d'un lancement à l'autre : un scénario Grist commence par « Se connecter ».
- **Mêmes scénarios, mêmes aperçus** : les fichiers restent écrits avec les adresses et les données de Michel. Au chargement, `adapterAuCompte` (`lib/compte.mjs`) réécrit l'hôte de l'instance (`mmaudet-drive.twake.linagora.com` → `twakeacademy-drive.twake.linagora.com`, de même pour settings, visio, docs, grist, notes, assistant) et les identifiants des données de démo (dossier du Drive, agenda, salon, document…), d'après les tables `DONNEES_MICHEL` et `DONNEES_DEMO` (mêmes clés). Les applications communes (mail-ng, calendar-ng, contacts, chat-ng, space, bbb) gardent leur adresse. Une nouvelle donnée de démo s'ajoute dans les deux tables. `npm run explorer` accepte aussi une adresse de l'instance de Michel.
- **Données** : les jeux de `donnees/` existent dans le compte de démo, sauf Space (section « Compte de démo » de chaque fichier).
- **Différences à l'image** : nom affiché « twakeacademy » (Paramètres), « twake academy » (Chat, Grist, identité de Mail), « twake-academy » (Space) ; avatar « T » ou « TA ». Le carnet « Mes contacts » liste l'annuaire de LINAGORA (vraies personnes) : à retirer de l'affichage comme pour Michel. Un sélecteur qui nomme l'agenda principal de Michel (« Michel-Marie MAUDET ») masque celui du compte de démo (« Mon calendrier »). Langue du compte : français, remise en français après une prise anglaise comme pour Michel ; Visio a sa propre langue, en anglais sur ce compte.
- **Sans accès** : Twake Space répond 403 à ce compte (« Vos espaces n'ont pas pu être chargés »).

## Écrire un scénario

Un fichier YAML par action : `scenarios/<module>/<action>.yml`. Exemple complet : `scenarios/mail/message-absence.yml`.

1. **Explorer en lecture seule** avec `npm run explorer` : relever le chemin et les libellés exacts (rôle et nom accessibles), sans jamais cliquer sur un bouton qui enregistre.
2. **Montrer au responsable éditorial** (Michel) la liste exacte des modifications du compte et obtenir son accord avant le premier tournage.
3. **Écrire le scénario** :
   - `url`, `titre` et `page` (FR/EN) ; `apercu` (étape dont l'écran ouvre la vidéo) ; `langue_compte` si l'application suit la langue du compte ;
   - `masques` : toute donnée réelle visible, par rôle et nom, par rectangle, ou par sélecteur CSS (`css`) pour un contenu qui apparaît d'un coup (suivi à chaque image) ;
   - `etapes` : un geste par étape (`cliquer`, `saisir`, `vider`, `cocher`, `touche`, `attendre`, `verifier`), avec `titre` et `voix` en FR et EN. Options : `capture` (`fichier`, `zone`, `marge`, `apres`, `englobe` : cadre autour de plusieurs cibles), `suite: true` (geste rattaché à l'étape précédente, même numéro), `zoom: false` (plan fixe), `diction` (orthographe pour la synthèse vocale), `duree` minimale ; cible délimitée par `dans: { role, name }` ;
   - `preparation` : gestes joués avant toute capture et avant le début du film (ouvrir le dossier de démo, vérifier l'écran). `verifier` avec `absent: true` refuse de tourner si une cible est affichée (une fenêtre de rédaction restée ouverte, par exemple) ;
   - options d'un geste : `delai` (attente maximale de la cible, en secondes, par exemple pour une génération par l'IA) et `si` (le geste n'est joué que si cette cible est affichée, utile dans la remise en état) ;
   - `garde_envoi: true` : tout envoi de mail est bloqué avant le serveur et fait échouer la prise ;
   - `remise_en_etat` : jouée **toujours**, même après un échec. Elle ramène le compte à son état de départ et le vérifie (`verifier`). `cocher` ne clique que si l'état diffère, pour qu'une remise jouée trop tôt n'active rien. `jmap` permet un appel JMAP avec la session de la page (`$compte` = identifiant du compte).
4. **Répéter** (`--mode repetition`), puis contrôler l'état du compte avec `npm run explorer`.

## Produire une page action

```bash
npm run tournage -- mail/message-absence --langue fr --mode captures
npm run voix -- generer mail/message-absence --langue fr
npm run tournage -- mail/message-absence --langue fr --mode film --voix
npm run montage -- mail/message-absence --langue fr --voix
```

Puis la même chose avec `--langue en`. Copier `out/<module>/<action>/<langue>/twake-<module>-<action>-<langue>.png` à côté de la page sous le nom `miniature.png` (réencodée sans métadonnées, `npm run check:images` le vérifie) et ajouter `miniature: ./miniature.png` sous l'identifiant YouTube.

## Relecture avant publication

- Ouvrir chaque capture : la cible est encadrée, aucune donnée réelle visible (avec le compte de Michel, seuls son nom et son avatar).
- Extraire des images de la vidéo (`ffmpeg -i out/…/twake-<module>-<action>-<langue>.mp4 -vf fps=1/2 images/%03d.png`) et les relire.
- Vérifier le film brut **image par image** sur les zones sensibles (liste des messages, identités) : une donnée en clair ne dure parfois que quelques images. Une mesure de netteté par image (filtre de contours) fait ressortir ces images.
- Lire les sous-titres (`.vtt`).
- Michel valide les captures et les vidéos avant tout commit et tout téléversement ; il téléverse lui-même sur YouTube.

## Environnement d'Athena (machine du studio de Michel)

- Les conteneurs Docker de la machine changent ses adresses IPv6 toutes les 20 à 30 s : Chromium coupe alors ses navigations (`ERR_NETWORK_CHANGED`). Le studio relance la navigation et refait une prise pendant laquelle une requête a été coupée.
- Sans gestionnaire de fenêtres, Chrome en plein écran perd un pixel : l'écran virtuel fait 1921×1081 pour que la page fasse exactement 1920×1080.
- ffmpeg tourne en `zerolatency` : sinon l'instant de la première image, qui cale les repères, est faux d'environ 1,5 s.

## HyperFrames

- Version épinglée : 0.9.45 (CLI `hyperframes`, dépendance de développement). Télémétrie désactivée (`npx hyperframes telemetry disable`).
- Composition : `index.html` à la racine du projet, rien d'autre de requis ; `#root` porte `data-composition-id="root"` et `data-duration` ; les éléments datés ont `class="clip"` ; la chronologie GSAP est enregistrée dans `window.__timelines['root']`.
- GSAP et polices sont copiés localement dans `assets/` (aucun CDN).
- Un `<video>` daté ne doit pas être dans un élément daté (`video_nested_in_timed_element`) : le conteneur zoomé `#ecran > #zoom` n'a pas de `data-start`, seule la vidéo est datée. Le zoom GSAP sur `#zoom` (transform-origin 0 0) fonctionne au rendu.
- `hyperframes check` signale les contrastes faibles et les textes de fin trop brefs (au moins 2 s à l'écran).
- Rendu d'une vidéo de 50 s : environ 3 min.
