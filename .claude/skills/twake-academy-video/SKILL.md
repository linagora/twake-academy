---
name: twake-academy-video
description: Produire les captures, la voix et la vidéo d'une fonctionnalité Twake pour Twake Academy avec le studio (studio/ : Playwright, Gradium, HyperFrames). À utiliser pour explorer une application Twake, écrire ou corriger un scénario YAML, tourner, monter, relire une vidéo, ou préparer son téléversement YouTube.
---

# Présenter une fonctionnalité en vidéo

Lis d'abord `studio/README.md` (commandes, options du scénario, relecture). Exemple complet : `studio/scenarios/mail/message-absence.yml` ; modèle : `docs/modeles/scenario.yml`.

## Règles de sécurité (vrai compte Twake)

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
npm run secrets                                               # clé Gradium et voix depuis OpenBao (une fois)
npm run login                                                 # session SSO, par VNC (quand elle expire)
npm run explorer -- <url> --langue fr --clic "button:Paramètres"   # relevé des libellés
npm run tournage -- <module>/<action> --langue fr --mode repetition
npm run tournage -- <module>/<action> --langue fr --mode captures   # captures dans le dossier de la page
npm run voix -- generer <module>/<action> --langue fr
npm run tournage -- <module>/<action> --langue fr --mode film --voix
npm run montage -- <module>/<action> --langue fr --voix
```

Puis la même chose avec `--langue en`. Livrables : `out/<module>/<action>/<langue>/twake-<module>-<action>-<langue>.{mp4,vtt,png}`. Ne jamais renommer en `video.mp4`.

## Voix

- Phrases courtes, naturelles, au vouvoiement, qui disent le geste et son effet. La voix lit le texte tel quel : un sigle épelé (« I A ») crée des silences ; utiliser `diction` pour corriger la prononciation sans changer le sous-titre.
- Écouter chaque phrase générée ; régénérer une phrase qui bute.

## Relecture avant livraison

- Ouvrir chaque capture : la cible est encadrée, aucune donnée réelle visible.
- Extraire une image toutes les 2 s de la vidéo et les relire ; contrôler le film brut image par image sur les zones sensibles.
- Lire les sous-titres `.vtt`.
- Livrer au responsable éditorial les `.mp4`, `.vtt` et `.png` : il valide et téléverse sur YouTube, puis donne les identifiants à ajouter dans la page (`youtube:`), avec `miniature.png` copiée à côté de la page.
