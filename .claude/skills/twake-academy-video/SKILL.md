---
name: twake-academy-video
description: Produire les captures, la voix et la vidéo d'une fonctionnalité Twake pour Twake Academy avec le studio (studio/ : Playwright, Gradium, HyperFrames). À utiliser pour explorer une application Twake, écrire ou corriger un scénario YAML, tourner, monter, relire une vidéo, ou préparer son téléversement YouTube.
---

# Présenter une fonctionnalité en vidéo

Lis d'abord `studio/README.md` (commandes, options du scénario, relecture) et la charte des vidéos et des voix (`src/content/docs/fr/contribuer/charte-videos.mdx`). Exemple complet : `studio/scenarios/mail/message-absence.yml` ; modèle : `docs/modeles/scenario.yml`.

## Règles de sécurité (vrai compte Twake)

- **Compte de démo seulement** : le studio pilote par défaut le compte de démo partagé (`twake-academy@linagora.com`, données fictives). Ne jamais utiliser `STUDIO_COMPTE=michel` : ce compte est réservé au studio du responsable éditorial. Le compte de démo est partagé : un créneau réservé par tournage, `--verifier-seulement` au début et à la fin, compte rendu en français avec ses données de démo intactes ; code 4 au premier geste = quelqu'un tourne peut-être en même temps, s'arrêter.
- **Personne n'est prévenu** : ce que la prise crée s'appelle « Démo Academy » et disparaît à la fin. Une invitation, un partage nominatif, une délégation, un transfert ou une réservation se remplit avec un contact fictif en `.example`, se montre, puis s'annule sans jamais être validé. `garde_chat: true` pour Twake Chat.
- **Explorer en lecture seule** (`npm run explorer`) : ne jamais cliquer sur un bouton qui enregistre, envoie ou supprime pendant l'exploration.
- **Accord préalable** : présenter au responsable éditorial la liste exacte des modifications que le scénario fera sur le compte, et attendre son accord avant le premier tournage.
- **Aucun envoi** : jamais de mail envoyé ni de destinataire saisi à l'écran. Scénario Mail : `garde_envoi: true`.
- **Aucune donnée réelle à l'image** : masques sur toute zone qui pourrait en montrer (liste des messages, dossiers, identités, contacts). Préférer les masques CSS (`css`), suivis à chaque image. Utiliser les données de démo (`npm run donnees`) plutôt qu'un contenu réel.
- **Remise en état** : le scénario ramène toujours le compte à son état de départ et le vérifie (`remise_en_etat`, `verifier`) ; ce qu'il crée ou change est déclaré dans `changements` (défait, puis contrôlé en lecture seule). Code de sortie 2 du tournage : la sortie liste ce qui n'a pas été remis, vérifier le compte à la main avant toute autre chose. `npm run tournage -- <id> --langue fr --verifier-seulement` relit l'état du compte sans rien tourner.
- **Langue** : le tournage et `apercu` vérifient la langue affichée avant le premier geste et avant chaque capture ; code 4 : l'application n'affiche pas la langue de la prise (Visio, Docs et BigBlueButton ont leur propre langue, à régler à la main).
- **Secrets** : rien de `~/.config/twake-academy-studio/` ne s'affiche ni ne se commite. Les fichiers d'`out/` (dont `echec.png`) peuvent contenir des données réelles : ne jamais les commiter.
- Dans les commandes enchaînées, `set -o pipefail` : un `| tail` masque sinon un échec.

## Chaîne de production

```bash
cd studio
npm run secrets                                               # clé Gradium, voix et compte de démo depuis OpenBao (une fois)
npm run login                                                 # compte de démo : connexion par script, sans VNC
npm run explorer -- <url> --langue fr --clic "button:Paramètres"   # relevé des libellés
npm run tournage -- <module>/<action> --langue fr --mode repetition
npm run tournage -- <module>/<action> --langue fr --mode captures   # captures dans le dossier de la page
npm run voix -- generer <module>/<action> --langue fr
npm run tournage -- <module>/<action> --langue fr --mode film --voix
npm run montage -- <module>/<action> --langue fr --voix
```

Puis la même chose avec `--langue en`. Livrables : `out/<module>/<action>/<langue>/twake-<module>-<action>-<langue>.{mp4,vtt,png}`. Ne jamais renommer en `video.mp4`.

## Voix

- **Deux voix pour tout le site**, copiées d'OpenBao par `npm run secrets` : la voix clonée de Michel-Marie Maudet en français, Garrett (catalogue Gradium) en anglais. Jamais `npm run voix -- definir` ni `cloner`. La voix française est celle d'une personne réelle : seulement pour les vidéos de Twake Academy.
- **Texte** : phrases courtes, au vouvoiement, qui disent le geste puis son effet, avec les libellés exacts de l'interface dans la langue de la prise. Rien qui ne vienne des sources.
- **`diction`** corrige la prononciation sans changer le sous-titre : MCP s'écrit « èm-cé-pé » en français et « M-C-P » en anglais (« M C P » et « M.C.P. » échouent : la voix française a dit « Monsieur C P ») ; en français, jamais de sigle en début de phrase (« Avec MCP Twake.ai, … ») ; ECS en français : « l'ECS » d'un trait (« E, C, S » donne « le, C, S ») ; CANUT en français : « Canu » ; « IA » et non « I A » ; bouton à l'infinitif en français : le participe (« Cliquez sur Créé »). « Twake.ai » et le module « Twake AI » se disent à l'anglaise, d'une seule traite : en français « Twake haieail » (« haie » et « ail » attachés ; « Twake haie-aïe » faisait entendre « AI » deux fois), « Twake-haieail » en tête de phrase, en anglais « Twake AI » ; `npm run transcrire -- … --langue en` puis `--langue fr` doivent entendre « Twake AI », un seul « AI », et ce mot se signale pour une écoute humaine.
- **Contrôle** : la synthèse varie d'une prise à l'autre. Écouter, puis `npm run transcrire -- <fichier.mp4>` (faster-whisper : `pip install --user faster-whisper`) sur la vidéo finale. Tout mot étrange (« Monsieur », « million », « Méga », un mot inconnu à la place d'un mot attendu) est un défaut, jamais un bruit de la transcription. Refaire la phrase : supprimer son `.wav` (nommé dans `voix.json`, dossier `out/<module>/<action>/<langue>/voix/`), corriger `diction` au besoin, relancer `voix generer`, le film et le montage, jusqu'à une transcription propre. Une vidéo publiée ne peut pas changer de son : elle serait à retirer et republier.

## Relecture avant livraison

- Ouvrir chaque capture : la cible est encadrée, aucune donnée réelle visible.
- Extraire une image toutes les 2 s de la vidéo et les relire ; contrôler le film brut image par image sur les zones sensibles.
- Lire les sous-titres `.vtt`.
- Lire la transcription (`npm run transcrire`) : code 0, aucun mot suspect.
- Livrer au responsable éditorial les `.mp4`, `.vtt` et `.png`, en français et en anglais : il valide et publie sur la chaîne @twakeai, puis donne les identifiants à ajouter dans la page (`youtube:`), avec `miniature.png` copiée à côté de la page. Ne jamais publier soi-même sur YouTube, ni sur une autre chaîne.
