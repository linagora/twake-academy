# Réunion de démo transcrite et réunions planifiées de Twake Visio

Créées le 2026-11-28 dans le compte de Michel (accord du jour), pour les pages Visio « Obtenir le compte rendu IA d'une
réunion » et « Planifier une réunion ». Elles restent dans le compte comme données de démo.

## Compte rendu IA d'une réunion

Une seule transcription réelle : réunion instantanée où Michel était seul, webcam factice (`visio-camera.md`) et micro
factice. Le micro lisait un compte rendu fictif du comité de pilotage du projet Horizon, dit par la voix française du
studio :

```bash
npm run voix -- essai --langue fr --texte "Bonjour à tous, et bienvenue au comité de pilotage du projet Horizon. …"
ffmpeg -i out/essai-voix-fr.wav -af "apad=pad_dur=2" -ar 48000 -ac 1 -c:a pcm_s16le out/audio/reunion-horizon-fr.wav
# Chromium : --use-file-for-fake-audio-capture=out/audio/reunion-horizon-fr.wav (le fichier tourne en boucle)
```

Outils de réunion › Transcrire après la réunion (langue détectée automatiquement, type de compte rendu « Compte rendu »),
lancé à 06:10 UTC, arrêté au bout d'une minute environ, réunion quittée. Ce qui en est sorti :

| Où | Quoi |
|---|---|
| LinTO Studio (studio.linto.ai) | le document de la transcription, pendant le traitement (le studio n'y a pas accès) |
| Mail de Michel | l'e-mail annoncé par Visio (« Vous recevrez un e-mail … dès que la transcription sera prête ») |
| Drive, `/_Reunions/Réunion - 2026 11 28 0610 - ajr-owlu-bfm/` (id `6b66485501994672ac0071f52dc0ab13`) | `2026 11 28 - Transcription.cozy-note` (note), `2026 11 28 - Résumé.docx` (compte rendu, document OnlyOffice), `2026 11 28 - Enregistrement.ogg` (audio), `Plus de détails dans LinTO.url` (raccourci vers LinTO Studio, arrivé un peu après) |

Le dossier est arrivé dans le Drive quelques secondes après l'arrêt de la transcription. Le contenu est entièrement
fictif (projet Horizon, Camille Martin, Julien Bernard, salle Atlas). La transcription commence par une phrase
inventée par la reconnaissance vocale (« Sous-titrage Société Radio-Canada ») : ne pas capturer la note de
transcription.

Les vrais comptes rendus de Michel sont rangés au même endroit (`/_Reunions/Réunion - <AAAA MM JJ HHMM> - <code de la
salle>/`) : ne jamais les capturer ni en citer le contenu.

## Planifier une réunion

| Où | Quoi |
|---|---|
| Twake Visio | deux salles « Créer une réunion pour une date ultérieure » (une pendant les captures françaises, une pendant les anglaises) : salles permanentes, sans participant, que l'interface ne permet pas de supprimer |
| Twake Calendar, agenda de démo « Démo Academy » | rendez-vous « Démo Academy », samedi 28 novembre 2026, 14:00–15:00 (heure de Paris), avec visioconférence, sans autre participant que Michel (organisateur) |
| Twake Calendar, agenda de démo « Academy demo » | rendez-vous « Academy demo », même créneau, même réglages |

Les rendez-vous sont hors de la semaine de démo (30 novembre – 4 décembre) : ils n'apparaissent pas dans les captures
de l'agenda.

Retrait : mettre le dossier de la réunion à la corbeille du Drive et supprimer les deux rendez-vous (« Supprimer
l'événement ») ; le document LinTO Studio, l'e-mail et les salles Visio restent.
