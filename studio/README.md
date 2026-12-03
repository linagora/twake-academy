# Studio Twake Academy

Chaîne de production des captures et vidéos des pages action (voir `docs/superpowers/specs/2026-11-14-guides-actions-mail-design.md`). Elle rejoue un scénario sur un vrai compte Twake, dans un Chromium affiché sur un écran virtuel, puis monte la vidéo avec HyperFrames. Hors des builds du site.

Les premiers scénarios ont été tournés avec le compte de Michel. Le studio pilote désormais par défaut le compte de démo dédié à Twake Academy, sans aucune donnée réelle et partagé par les contributeurs (voir « Compte de démo ») ; le compte de Michel demande `STUDIO_COMPTE=michel`. Règles des vidéos et des voix : page « Charte des vidéos et des voix » (`src/content/docs/fr/contribuer/charte-videos.mdx`). Guide complet : page « Contribuer » de la version interne du site (`src/content/docs/fr/contribuer/`).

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
| `compte-demo.json` | identifiants du compte de démo (`identifiant`, `mot_de_passe`), pour sa reconnexion automatique (`npm run secrets`) |
| `vnc.password` | mot de passe VNC, lu par x11vnc (`-passwdfile`), jamais passé en argument |
| `Xauthority-<n>` | cookie d'accès à l'écran virtuel |
| `gradium-api-key` | clé de l'API Gradium (`npm run secrets`) |
| `voices.json` | identifiants des voix, par langue (`fr`, `en`) (`npm run secrets`) ; en anglais, la voix Garrett du catalogue Gradium |
| `youtube-client.json` | client OAuth « application de bureau » du projet Google Cloud de Michel (YouTube Data API v3) |
| `youtube-token.json` | jeton de rafraîchissement de la chaîne @twakeai (`npm run youtube -- login`) |
| `profil-youtube-chrome/` | profil Google Chrome du navigateur YouTube Studio, connecté au compte Google de Michel (`npm run youtube-navigateur -- connexion`) |

Rien de ce dossier ne s'affiche ni ne se commite. Le jeton JMAP utilisé par la remise en état reste en mémoire.

La clé Gradium, les voix et les identifiants du compte de démo sont partagés dans OpenBao (`https://obao.linagora.com`, namespace `twakeacademy/demos`, secret `twake-academy/studio`, champs `gradium-api-key`, `voices` et `compte-demo`). `npm run secrets` les copie dans ce dossier avec le jeton OpenBao de la personne : variable `BAO_TOKEN` (copiée depuis l'interface web d'OpenBao, connexion OIDC), sinon `~/.vault-token` (`bao login -method=oidc`).

## Commandes

Toutes depuis `studio/`.

| Commande | Rôle |
|---|---|
| `npm run secrets` | Copie la clé Gradium, les voix et les identifiants du compte de démo depuis OpenBao (voir Secrets) |
| `npm run login` | Ouvre le navigateur sur l'écran virtuel, accessible en VNC, pour se connecter au SSO. Compte de démo : connexion par script, sans VNC (voir « Compte de démo ») |
| `npm run explorer -- <url> --langue fr [--clic "role:Nom"]… [--sortie nom]` | Lecture seule : capture et arbre d'accessibilité après chaque clic, dans `out/exploration/` |
| `npm run apercu -- <module> --langue fr\|en [--vue fichier.png]… [--sortie dossier]` | Aperçus produit de la page module et de sa diapo (`apercus/<module>.yml`), dont les captures de la section « Fonctionnalités » (`fonction-*.png`) : captures plein écran ou recadrées (`zone`), sans cadre ni flou, enregistrées à côté de la page (ou dans `--sortie`, pour un essai). Les données réelles sont retirées de l'affichage (`retirer`, commun ou propre à une vue, sélecteurs CSS, texte ou `{ fr, en }` ; `style` pour vider un champ qui contient un jeton) et la vue montre des données de démo. Gestes : `cliquer` (`force` si un calque recouvre la cible), `attendre`, `survoler`, `saisir` (champ de recherche seulement), `touche` ; cible par rôle, texte ou `css`, avec `dans` et `index` (même syntaxe que le tournage, voir « Cibles »). Chaque vue part d'une page neuve. Garde-fou de langue comme le tournage (code `4`). Lecture seule ; langue du compte remise en français à la fin |
| `npm run tournage -- <module/action> --langue fr\|en --mode repetition\|captures\|film [--voix]` | Joue le scénario : répétition, captures (dans le dossier de la page) ou film (`out/<module>/<action>/<langue>/rush.mp4` et `reperes.json`). La langue de l'interface est vérifiée avant le premier geste, avant chaque capture et autour du film (voir « Garde-fou de langue ») |
| `npm run tournage -- <module/action> --langue fr\|en --verifier-seulement` | Relit l'état du compte sans rien tourner : langue du compte au repos (français), langue affichée par l'application et chaque entrée de `changements` (contrôle en lecture seule). En anglais, la langue du compte est basculée le temps de la lecture, puis remise. Code `0` si tout est dans l'état de départ, `2` sinon (la liste dit quoi) |
| `npm run voix -- generer <module/action> --langue fr\|en` | Synthétise les phrases du scénario (`voix/`, `voix.json` avec les durées) |
| `npm run voix -- essai --langue fr --texte "…"` · `definir --langue en --voix <id>` · `cloner <wav> --langue fr` | Essai d'une voix, choix ou clonage (responsable éditorial seulement : les voix du site sont fixées dans OpenBao) |
| `npm run transcrire -- <fichier.mp4>… [--langue en]` | Transcription de contrôle de la voix (faster-whisper `small`, `pip install --user faster-whisper`), langue tirée du nom du fichier : phrases avec leurs temps, silences de plus de 0,6 s (`PAUSE`), mots qui trahissent une erreur de la voix (`SUSPECT` : « Monsieur », « million », « méga »). Code `2` s'il y a un mot suspect. `--langue` impose la langue, avec un vocabulaire réduit à « Twake, LINAGORA. » : en anglais puis en français, une voix française doit faire entendre « Twake AI », un seul « AI » |
| `npm run youtube -- login` · `chaine` · `videos` · `playlist <module> --langue fr\|en` · `publier <module/action> --langue fr\|en --video <id>` · `visibilite --video <id> --visibilite private` | Chaîne YouTube @twakeai par l'API : connexion (adresse à ouvrir, puis `--retour "<adresse copiée>"`), vérification, liste des vidéos, et pour une vidéo téléversée à la main : titre, description, langue, sous-titres, miniature et playlist du module (« Twake Mail — Tutoriels » / « Tutorials »). Les envois de vidéos par l'API restent privés tant que le projet Google n'est pas audité ; `visibilite` ne change que la visibilité (50 unités de quota) |
| `npm run youtube-navigateur -- connexion` · `verifier` | Navigateur YouTube Studio (Google Chrome, écran `:97`, VNC 5904) : connexion de Michel au compte Google par VNC, une fois ; `verifier` dit si la session ouvre encore YouTube Studio (voir « YouTube Studio par le navigateur ») |
| `npm run youtube-studio -- publier <module/action> --langue fr\|en [--video <id> \| --remplace <id>]` | Publie une vidéo sur @twakeai par YouTube Studio, sans quota d'API : retrouve la vidéo déjà téléversée (ou téléverse le `.mp4`), pose titre, description, langue, public visé, « Oui » à « Utilisation de l'IA », miniature, sous-titres et playlist du module, puis la passe en Publique si tous les contrôles sont bons et affiche `youtube: <id>`. Idempotente. `--remplace <ancien id>` téléverse le nouveau `.mp4` d'une vidéo déjà publiée sous le même titre (une voix corrigée : YouTube ne change pas le son d'une vidéo en ligne). Toujours sous `flock -w 3600 ~/.cache/twake-academy-youtube.lock` (voir « YouTube Studio par le navigateur ») |
| `npm run youtube-studio -- declarer-ia [--video <id>]` | Répond « Oui » à « Utilisation de l'IA » (contenu modifié ou synthétique) sur chaque vidéo citée dans le frontmatter des pages du site, ou sur la seule vidéo `--video` ; rien d'autre ne change. Idempotente, sous le même verrou |
| `npm run youtube-studio -- supprimer --video <id> [--essai]` | Supprime définitivement une vidéo remplacée, seulement si aucune page du dépôt ni la vidéothèque en ligne (`/fr/videos/`, `/en/videos/`) ne la cite plus : publier d'abord le site. `--essai` décrit la confirmation de YouTube Studio et la referme. Réservé au responsable éditorial, sous le même verrou |
| `npm run montage -- <module/action> --langue fr\|en [--voix] [--brouillon]` | Monte la vidéo, ses sous-titres et sa miniature, nommés `twake-<module>-<action>-<langue>` (`.mp4`, `.vtt`, `.png`) |
| `npm run animation -- <module/action> --langue fr\|en [--brouillon]` | Vidéo sans tournage (scénario avec `animation: <module>/<action>`, sans `url` ni geste) : rend la scène HyperFrames `animations/<module>/<action>/index.html` en `rush.mp4`, chaque étape durant sa voix (`voix.json`) plus 0,6 s, et écrit ses repères ; puis `npm run montage` comme pour un film. Le modèle reçoit `{{LANGUE}}`, `{{DUREE}}` et `{{ETAPES}}` (début et fin de chaque étape) ; ses textes existent en deux langues (`lang`) ; `site.json` y copie des images du site. Une étape à `plans: [{ film, etape }]` montre à la place de la scène des étapes de films déjà tournés (leur `rush.mp4`, dans la langue de la vidéo), accélérées ensemble ou prolongées pour durer sa voix, chacune avec son zoom (vidéo qui assemble les films, comme `presentation/generale`) ; une animation rendue (son `rush.mp4` et ses repères) sert aussi de film (`presentation/academy` assemble le site filmé et la fenêtre de discussion animée de `presentation/academy-assistant`). Pour caler des plans sur les mots d'une voix dite d'un trait, la `duree` de leurs étapes se donne par langue (`{ fr, en }`). Options : `service` (nom en grand dans l'ouverture, à la place du module), `numeros: false` (titres sans numéro), `bulle: false` sur une étape (carton sans titre ; sans voix, il n'a pas de sous-titre) |
| `npm run enregistrement -- <module/action> --langue fr\|en` | Vidéo tirée d'un enregistrement d'écran fait hors du studio (scénario avec `enregistrement: { fichier, cadre, masques }`, fichier posé dans `out/<module>/<action>/<langue>/`, jamais commité) : garde la zone `cadre`, peint les `masques` (rectangles, de la seconde `de` à la seconde `a`, ou tout du long), et pour chaque étape montre un passage (`source: [début, fin]`, accéléré ou prolongé selon sa voix) ou une image (`fige`) ; `efface: true` fait disparaître le texte gris clair (raisonnement d'un agent IA) ; `cible: { rect }` guide le zoom. Écrit `rush.mp4` et ses repères ; puis `npm run montage`. Relever les zones sensibles par OCR (tesseract) avant, et relire chaque image du rush après |
| `npm run donnees -- importer\|retirer <nom> --langue fr\|en` | Données de démo (`donnees/<nom>.yml`) : par exemple `mail-boite-demo`, un dossier de mails fictifs importés par JMAP, sans aucun envoi. Le retrait vérifie que le dossier ne contient que des mails de démo |
| `npm test` · `npm run test:integration` | Tests unitaires · tests avec écran virtuel et navigateur |

Codes de sortie de `tournage` : `0` succès ; `1` échec (la remise en état a été faite) ; **`2` compte non remis en état : vérifier le compte à la main** ; `3` session expirée (relancer `npm run login` ; compte de démo : la reconnexion automatique a échoué) ; `4` langue de l'interface incorrecte, même après la remise de la langue du compte : prise arrêtée avant l'image fautive, remise en état faite.

Avec le code 2, la fin de la sortie nomme chaque chose non remise : langue du compte, élément de `changements` encore présent (ou déjà présent avant la prise), geste de la remise en état en échec. En `--mode film`, si toutes les étapes ont été jouées et le film arrêté proprement, les repères (`reperes.json`) sont tout de même enregistrés : le montage reste possible une fois le compte vérifié et remis à la main.

```text
!!! COMPTE DEMO NON REMIS EN ÉTAT : vérifiez-le à la main avant toute autre commande.
    - langue du compte : toujours en « English » : remettez « Français » à la main (https://twakeacademy-settings.twake.linagora.com/#/profile). …
    - réponse automatique : encore présent après la remise en état (changements[0].controle[0] (jmap) : Contrôle JMAP : 0.list.0.isEnabled vaut true, attendu false)
```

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

- **Choix du compte** : `STUDIO_COMPTE=demo|michel`, `demo` par défaut depuis le 2 décembre 2026 (un contributeur qui oublie la variable ne filme pas sa propre boîte : Mail, Agenda et Chat ont la même adresse pour tous les comptes). Le studio de Michel écrit `STUDIO_COMPTE=michel`. Toute autre valeur arrête la commande. Le compte choisit le profil Chromium, la session, l'écran virtuel (`:99` pour Michel, `:98` pour le compte de démo ; `STUDIO_DISPLAY` reste prioritaire), le port VNC (5901, 5903) et l'instance Twake (`mmaudet`, `twakeacademy`). Réglages dans `lib/compte.mjs`.
- **Verrou** : une commande à la fois par compte, sous `flock ~/.cache/twake-academy-studio.lock` (Michel) ou `flock ~/.cache/twake-academy-studio-demo.lock` (démo). Les deux comptes tournent en même temps, chacun sur son écran.
- **Reconnexion automatique** : quand une page tombe sur le formulaire du SSO (`sso.linagora.com`), le studio le remplit avec `compte-demo.json`, confirme la page « Continue to your account » de Synapse (Twake Chat), puis enregistre la session. Le code de sortie 3 ne reste que si cette reconnexion échoue (mot de passe changé, second facteur ajouté…). Aucun VNC.
- **`STUDIO_COMPTE=demo npm run login`** : se connecte par script, ouvre chaque application une fois et dit lesquelles s'ouvrent ; clique aussi la connexion propre à Docs, Grist et BigBlueButton et accepte, la première fois, le consentement du SSO (« L'application voudrait : … »). Grist ne garde pas sa session d'un lancement à l'autre : un scénario Grist commence par « Se connecter ».
- **Mêmes scénarios, mêmes aperçus** : les fichiers restent écrits avec les adresses et les données de Michel. Au chargement, `adapterAuCompte` (`lib/compte.mjs`) réécrit l'hôte de l'instance (`mmaudet-drive.twake.linagora.com` → `twakeacademy-drive.twake.linagora.com`, de même pour settings, visio, docs, grist, notes, assistant) et les identifiants des données de démo (dossier du Drive, agenda, salon, document…), d'après les tables `DONNEES_MICHEL` et `DONNEES_DEMO` (mêmes clés). Les applications communes (mail-ng, calendar-ng, contacts, chat-ng, space, bbb) gardent leur adresse. Une nouvelle donnée de démo s'ajoute dans les deux tables. `npm run explorer` accepte aussi une adresse de l'instance de Michel.
- **Données** : les jeux de `donnees/` existent dans le compte de démo, sauf Space (section « Compte de démo » de chaque fichier).
- **Différences à l'image** : nom affiché « Twake Academy » (Paramètres, Drive, Notes, Twake AI, Chat, Grist, identité de Mail, menus de Visio et de Docs), sauf là où il vient de l'annuaire et ne se change pas dans l'application : « twake academy » (Agenda, Contacts, BigBlueButton, dont la salle « twake academy's Room ») ; avatar « TA », « T » dans Mail. Le carnet « Mes contacts » liste l'annuaire de LINAGORA (vraies personnes) : à retirer de l'affichage comme pour Michel. Un sélecteur qui nomme l'agenda principal de Michel (« Michel-Marie MAUDET ») masque celui du compte de démo (« Mon calendrier »). Langue du compte : français, remise en français après une prise anglaise comme pour Michel ; Visio a sa propre langue, en anglais sur ce compte (le garde-fou de langue refuse donc une prise Visio française tant qu'elle n'est pas réglée). Twake AI : l'assistant par défaut s'appelle « Twake Assistant » (menu en `menuitem`), pas « Twake Agent » : `ia/creer-assistant` et `ia/resumer-rediger` sont écrits pour ce compte. Mail affiche une fois par version la fenêtre « Du nouveau dans Twake Mail », qui rend la boîte inerte : la fermer en préparation (voir « Cibles »).
- **Sans accès** : Twake Space répond 403 à ce compte (« Vos espaces n'ont pas pu être chargés »). Dans Twake Chat, « Ajouter depuis Twake Drive » (« Twake Drive n'a pas pu s'ouvrir… ») et Scribe (« Twake Assistant n'a pas pu réécrire le message ») échouent : Twake Chat cherche la pile Twake du compte à l'adresse tirée de son identifiant (`twake-academy.twake.linagora.com`, inexistante) et non à celle de l'instance (`twakeacademy`), relevé du 2026-11-28 ; `chat/partager-fichier-drive` et `chat/ecrire-avec-scribe` attendent qu'un administrateur aligne les deux noms.

## Écrire un scénario

Un fichier YAML par action : `scenarios/<module>/<action>.yml`. Exemple complet : `scenarios/mail/message-absence.yml`.

1. **Explorer en lecture seule** avec `npm run explorer` : relever le chemin et les libellés exacts (rôle et nom accessibles), sans jamais cliquer sur un bouton qui enregistre.
2. **Montrer au responsable éditorial** (Michel) la liste exacte des modifications du compte et obtenir son accord avant le premier tournage.
3. **Écrire le scénario** :
   - `url`, `titre` et `page` (FR/EN) ; `apercu` (étape dont l'écran ouvre la vidéo) ; `langue_compte` si l'application suit la langue du compte ;
   - `masques` : toute donnée réelle visible, par rôle et nom, par rectangle, ou par sélecteur CSS (`css`) pour un contenu qui apparaît d'un coup (suivi à chaque image) ;
   - `etapes` : un geste par étape (`cliquer`, avec `double: true` pour un double clic, comme pour ouvrir un dossier du Drive, et `modificateurs: [Control]` pour un Ctrl+clic, qui ajoute un fichier du Drive à la sélection ; `montrer` ou `survoler`, le curseur va sur la cible sans cliquer ; `saisir`, `vider`, `cocher`, `choisir` (option d'une liste déroulante native, par son libellé : `option`), `touche`, `attendre`, `verifier` ; `aller`, qui ouvre une adresse ou, sans `url`, recharge celle du scénario ; `glisser`, qui prend la cible en son centre et la lâche au centre de `vers`, à la hauteur de `hauteur` si elle est donnée : un rendez-vous déplacé vers la colonne d'un jour, à la ligne d'une heure), avec `titre` et `voix` en FR et EN. Options : `capture` (`fichier`, `zone`, `marge`, `apres`, `englobe` : cadre autour de plusieurs cibles, `encadre` : élément entouré de rouge), `suite: true` (geste rattaché à l'étape précédente, même numéro), `zoom: false` (plan fixe), `diction` (orthographe pour la synthèse vocale), `duree` minimale (une par langue possible, `{ fr, en }`) ; cibles décrites dans « Cibles » ;
   - `preparation` : gestes joués avant toute capture et avant le début du film (ouvrir le dossier de démo, vérifier l'écran). `verifier` avec `absent: true` refuse de tourner si une cible est affichée (une fenêtre de rédaction restée ouverte, par exemple) ;
   - options d'un geste : `delai` (attente maximale de la cible, en secondes, par exemple pour une génération par l'IA), `si` (le geste n'est joué que si cette cible est affichée, utile dans la remise en état ; vaut pour tout geste, `aller` compris) et `langues` (étape ou geste joué dans ces langues seulement, par exemple `langues: [fr]` : les autres langues ne le voient pas, ni sa voix ; ses textes peuvent alors être donnés sans `{ fr, en }`) ; `ajouter: true` sur `saisir` (le texte s'insère au curseur, sans remplacer le contenu du champ : une réponse écrite au-dessus du message cité) ; `saisir` sans `cible` (ni clic ni sélection : la frappe arrive là où est déjà le curseur, par exemple dans le menu « / » de Docs que la frappe précédente a ouvert et qu'un clic refermerait) ; `coller: true` sur `saisir` (le texte arrive d'un coup, comme collé : un champ de destinataire ne cherche que l'adresse complète, aucune vraie personne de l'annuaire n'est suggérée lettre après lettre) ; `fichiers: [donnees/…]` sur `cliquer` (le clic ouvre le sélecteur de fichiers du système, servi par le studio avec ces fichiers, chemins depuis `studio/` ; rien ne s'affiche à l'écran ; interdit dans un contrôle) ;
   - `camera_factice` (vidéo `.mjpeg` ou `.y4m`) et `micro_factice` (son `.wav`, lu en boucle, un par langue possible) : webcam et micro remplacés par ces fichiers, chemins depuis `studio/` (Visio, BigBlueButton ; voir `donnees/visio-camera.md` et `donnees/visio-compte-rendu-demo.md`) ;
   - `garde_envoi: true` : tout envoi de mail est bloqué avant le serveur et fait échouer la prise ;
   - `garde_chat: true` : tout message de Twake Chat envoyé, modifié ou supprimé (Matrix `/send/`, `/redact/`) est bloqué avant le serveur et fait échouer la prise ; les accusés de lecture, la saisie en cours et les règles de notification (sourdine) passent ;
   - `remise_en_etat` : jouée **toujours**, même après un échec. Elle ramène le compte à son état de départ et le vérifie (`verifier`). `cocher` ne clique que si l'état diffère, pour qu'une remise jouée trop tôt n'active rien. `jmap` permet un appel JMAP avec la session de la page (`$compte` = identifiant du compte) ;
   - `changements` : ce que la prise crée ou change dans le compte, défait puis contrôlé (voir « Créer, montrer, supprimer ») ;
   - `langue_temoins` (rare) : libellés témoins de la langue pour un écran où ni l'attribut `lang` ni les témoins de l'application n'apparaissent, `{ fr: cible, en: cible }` (voir « Garde-fou de langue »).
4. **Répéter** (`--mode repetition`), puis relire l'état du compte avec `--verifier-seulement`.

### Cibles

Même syntaxe dans les scénarios et les aperçus (`lib/cible.mjs`) : un sélecteur relevé pour l'un se recopie dans l'autre. Toute cible (geste, `si`, `capture.encadre`, `englobe`, masque, contrôle) est l'une de :

| Cible | Désigne |
|---|---|
| `{ role: button, name: Créer }` | rôle et nom accessibles (`exact: false` pour un nom partiel ; sans `name`, tout élément de ce rôle) |
| `{ texte: Démo Academy }` | texte affiché |
| `{ css: 'tr:has-text("Thomas Martin")' }` | sélecteur CSS (syntaxe Playwright : `:has()`, `:has-text()`…), pour un élément sans nom accessible |
| `{ rect: [x, y, largeur, hauteur] }` | rectangle de l'écran (tournage seulement) |

Sauf pour `rect`, deux options : `dans: <cible>` délimite la recherche à un conteneur (une fenêtre, une ligne de tableau) ; `index: n` choisit le n-ième élément **visible** quand plusieurs correspondent (`0` le premier, `-1` le dernier). Sans `index`, le tournage refuse une cible ambiguë (« préciser dans: ou index: ») ; l'aperçu prend le premier élément trouvé, comme avant. Chaque texte peut être donné par langue (`{ fr, en }`). La cible est cherchée dans la page, puis dans ses cadres (Visio, Docs, Grist). Un masque `{ css }` sans `dans` ni `index` est suivi par le calque à chaque image ; avec l'un des deux, il est mesuré par le studio comme un masque par rôle.

```yaml
# Fenêtre « Du nouveau dans Twake Mail » : son seul bouton, désigné sans libellé, en français comme en anglais.
- action: cliquer
  cible: { css: button, dans: { css: '[role="dialog"]:has(a[href^="https://chat-ng.linagora.com/rooms/"])' } }
  si: { css: '[role="dialog"]:has(a[href^="https://chat-ng.linagora.com/rooms/"])' }
# Bouton « Plus d'actions » de la ligne du contact de démo.
- action: cliquer
  cible: { role: button, name: { fr: Plus d'actions, en: More actions }, dans: { css: '[role="row"]:has-text("Thomas Martin")' } }
```

### Créer, montrer, supprimer (`changements`)

Un scénario qui crée un élément (assistant, contact, rendez-vous, règle) ou change un réglage le déclare dans `changements`, une entrée par élément :

- `nom` : ce que le code 2 nommera s'il n'est pas remis (« l'assistant « Démo Academy » ») ;
- `defaire` (facultatif) : gestes qui le suppriment, joués après `remise_en_etat` si la prise a commencé ses étapes, avec `si` pour ne rien faire quand l'élément n'existe pas. Si la remise en état a échoué, rien n'est défait (écran dans un état inconnu) : seul le contrôle est joué ;
- `controle` : gestes en **lecture seule** qui constatent l'état de départ, typiquement `verifier` avec `absent: true`. Gestes admis : `cliquer` (ouvrir un menu), `montrer`, `survoler`, `touche`, `attendre`, `aller`, `verifier`, `jmap` en `…/get` ou `…/query` seulement. Il se suffit à lui-même : il part de l'écran où il est joué (page qui vient de s'ouvrir, ou fin de la remise en état), au besoin après un `aller` qui recharge la page pour lire l'état gardé par le serveur.

Le contrôle est joué **avant la prise** (un élément déjà présent, reste d'une prise précédente ou vrai élément du même nom, arrête tout sans y toucher : code 2), **après la remise en état** (élément encore présent : code 2, nommé) et par `--verifier-seulement`. Exemple : `scenarios/mail/message-absence.yml` (réponse automatique, contrôlée par JMAP).

### Garde-fou de langue

Une prise française tournée sur un compte resté en anglais après une série anglaise ne passe plus. Le studio vérifie que l'application affiche la langue de la prise **avant le premier geste**, **avant chaque capture** (aux mêmes étapes en répétition), **au début et à la fin du film**, et dans `apercu` avant le premier geste et avant chaque image.

- **Indices** (`LANGUES_APPLICATIONS`, `lib/langue.mjs`), par application reconnue à l'hôte de la page ou de son cadre : l'attribut `lang` du document quand il suit la langue affichée (Mail, Drive, Agenda, Contacts, Space, Chat, Twake AI, Notes, Paramètres, cadre de Visio), et des libellés témoins propres à chaque langue (« Rédiger » / « Compose », « Créer » / « Create »…). Un témoin visible d'une seule langue l'emporte sur l'attribut ; avant le premier geste, le studio attend quelques secondes qu'un témoin s'affiche. Docs, Grist et BigBlueButton n'ont pas d'attribut `lang` : seuls leurs témoins comptent (BigBlueButton : onglets Salles / Rooms et Enregistrements / Recordings, boutons de Greenlight et de la réunion, en français et en anglais). Relevés du 2026-11-28 sur le compte de démo.
- **Avant le premier geste**, si la langue n'est pas la bonne, le studio remet la langue du compte (`langue_compte` du scénario, sinon les paramètres Twake du compte piloté), recharge la page et revérifie. Si l'écart persiste : code `4`, prise arrêtée. Une application qui a sa propre langue n'est pas réglée par le compte : Visio (réunion › Plus d'options › Paramètres › Général › Langue de l'application), Docs (son profil), BigBlueButton (profil Greenlight). L'écart est alors signalé avec l'endroit où la régler, à la main.
- **Pendant la prise**, un écart arrête la prise avant l'image (code `4`, remise en état faite). Un écran sans aucun indice est signalé une fois (« non vérifiable, relire les images ») sans arrêter la prise.
- Le journal dit chaque vérification : `langue vérifiée avant 03-activer.png : français`.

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
- Transcrire la vidéo finale (`npm run transcrire`) : aucune phrase ne bute, aucun mot suspect.
- Les captures et les vidéos d'un contributeur sont relues par le responsable éditorial, dans sa pull request et avant toute publication. Depuis le 29 novembre 2026, sur le studio de Michel, une vidéo relue sans aucun doute (images, transcription propre, sigles bien lus) est publiée directement sur @twakeai avec `npm run youtube-studio -- publier` ; au moindre doute, elle reste privée jusqu'à ce que Michel l'écoute.

## YouTube Studio par le navigateur

L'API YouTube limite la chaîne à une quinzaine de publications par jour (téléversement et sous-titres coûtent cher en quota). `npm run youtube-studio` fait la même publication dans YouTube Studio, piloté dans un Google Chrome sur athena (`lib/youtube-navigateur.mjs`) : aucun appel à l'API.

```bash
flock -w 3600 ~/.cache/twake-academy-youtube.lock npm run youtube-studio -- publier mail/boite-partagee --langue en
```

- **Verrou** : toute commande qui ouvre ce navigateur passe sous `flock -w 3600 ~/.cache/twake-academy-youtube.lock` (le script npm ne le prend pas lui-même : un second `flock` sur le même fichier attendrait l'heure entière). Sans verrou, une seconde commande s'arrête sur « écran :97 déjà utilisé ».
- **Session** : Michel se connecte une fois au compte Google par VNC (`npm run youtube-navigateur -- connexion`). Si la session a expiré, la commande s'arrête (code `3`) : c'est à lui de se reconnecter, un script ne relance jamais `connexion`.
- **Chaîne** : le compte Google ouvre par défaut la chaîne personnelle de Michel. La commande ouvre `studio.youtube.com/channel/UCYO9DtLK0SN7tgs1ugnTf6A`, change de chaîne par la liste des chaînes du compte (`youtube.com/account`, « @twakeai ») si Studio refuse, et vérifie avant chaque écriture que la chaîne active (`ytcfg` `CHANNEL_ID`) est Twake AI, et que la vidéo lui appartient (page de lecture). Sinon, arrêt (code `4`). Aucune capture hors de la chaîne Twake AI.
- **Livrables** : `out/<module>/<action>/<langue>/twake-<module>-<action>-<langue>.{mp4,vtt,png}`, sinon `~/Downloads/Twake/videos-academy/<module>/`.
- **Vidéo existante** : sans `--video`, la liste des contenus de Studio (brouillons compris) est lue en entier ; une vidéo au même titre, ou au titre que Studio donne à un téléversement (le nom du fichier sans `.mp4`), est complétée au lieu d'être téléversée de nouveau. Plusieurs candidates ou liste incomplète : arrêt, préciser `--video <id>`.
- **Téléversement** : sans vidéo existante, le `.mp4` part par la fenêtre « Importer des vidéos » ; la commande attend que la vidéo soit lisible (page de lecture), quitte l'assistant (la vidéo reste en brouillon privé) et la complète comme les autres. Ce chemin n'a pas encore servi sur une vraie vidéo (29 novembre 2026) : surveiller le premier envoi.
- **Métadonnées** : titre, description et playlist calculés comme pour l'API (`metadonneesVideo`, `playlistDe`) ; langue de la vidéo et du titre ; « Non, elle n'est pas conçue pour les enfants » ; « Oui » à « Utilisation de l'IA » (voir ci-dessous) ; miniature (`.png`) si la vidéo n'en a pas de personnalisée. La playlist du module doit exister : sinon la commande le dit et ne la crée pas.
- **Sous-titres** : le `.vtt` est importé (« avec les données de synchronisation ») dans la langue de la vidéo, puis la piste est publiée ; un brouillon de piste déjà importé du même fichier est publié sans nouvel import. Contrôle : la piste apparaît dans la réponse du lecteur (page de lecture lue avec la session).
- **Publication** : la vidéo passe en Publique (assistant « Modifier le brouillon » pour un brouillon, menu Visibilité sinon) seulement si tout est relu et conforme : vidéo lisible (téléversement fini), titre, description, langues, public visé, « Oui » à « Utilisation de l'IA », sous-titres publiés, miniature, playlist. Sinon elle reste privée et la commande dit ce qui manque (code `2`). Une vidéo déjà publique n'est jamais repassée en privée. La publication est confirmée par oEmbed (HTTP 200).
- **Voix de synthèse déclarées** (Michel, 29 novembre 2026) : nos voix sont générées (voix clonée de Michel en français, voix Gradium en anglais), cas que les règles de YouTube citent (« générer par synthèse la voix d'une personne pour narrer une vidéo »). Chaque vidéo répond donc « Oui » à « Utilisation de l'IA » (paramètres avancés de la page Détails) ; YouTube ajoute un libellé. Pour les vidéos déjà en ligne : `npm run youtube-studio -- declarer-ia` parcourt les identifiants `youtube:` du frontmatter des pages (`src/content/docs/**/*.mdx`, sans `A_COMPLETER`), ignore toute vidéo qui n'est pas positivement sur la chaîne Twake AI (page de lecture), passe à la suivante si elle est déjà à « Oui », sinon répond « Oui », enregistre (la requête `metadata_update` de Studio doit partir et répondre 200), recharge et vérifie que la réponse tient et que titre, description et visibilité n'ont pas bougé. État de chaque vidéo, puis un total ; code `2` si au moins un échec (capture `out/youtube/<id>-erreur.png`). Essai sur une vidéo : `--video <id>`.
- **Codes de sortie** : `0` publique et complète (`declarer-ia` : aucun échec ; `supprimer` : supprimée) · `1` erreur · `2` laissée privée, ou publique mais incomplète (`declarer-ia` : au moins un échec) · `3` session Google expirée · `4` pas sur la chaîne Twake AI.
- **Captures** : seulement en cas d'erreur, dans `out/youtube/<id>-erreur.png`, sur la chaîne Twake AI ; à supprimer une fois lues (la commande efface la sienne quand elle réussit).
- **Si Studio change d'interface** : les sélecteurs sont regroupés en tête de `bin/youtube-studio.mjs` (objet `S`, relevés le 2026-11-29, interface en français). Les plus exposés : la case de playlist (le clic doit viser `ytcp-checkbox-lit`, la case seule est masquée par son conteneur), le menu des langues (`tp-yt-paper-item[test-id="en"]`), la page Langues (`ytgn-…`), l'éditeur de sous-titres (`ytve-captions-editor-modal`, boutons `#publish-button`, `#close-button` ; le bouton « Continuer » de l'import, sans identifiant depuis décembre 2026, est repéré par son libellé), le menu d'options de la page Détails (`#overflow-menu-button`, entrée `test-id="VIDEO_DELETE"`), l'assistant de publication (`#step-badge-3`, bouton radio `name="PUBLIC"`, `#done-button`), la question « Utilisation de l'IA » (`ytkp-altered-content-select`, boutons `name="VIDEO_HAS_ALTERED_CONTENT_YES"` / `_NO`), la requête d'enregistrement (`video_manager/metadata_update`) et la réponse JSON de la liste des contenus (`list_creator_videos`). Les paramètres avancés finissent de s'initialiser après leur dépliage : un choix fait trop tôt est effacé sans bruit et « Enregistrer » redevient inactif sans rien envoyer ; la commande attend 2,5 s après le dépliage, puis vérifie que la réponse tient avant d'enregistrer.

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
