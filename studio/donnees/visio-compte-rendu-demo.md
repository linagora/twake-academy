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

Rubriques du compte rendu de démo (`2026 11 28 - Résumé.docx`, type « Compte rendu », relu le 2026-11-28) : En bref,
Participants, Personnes mentionnées, Sujets abordés, Décisions actées, Pistes et propositions non actées, Actions à
mener, Chiffres et dates clés, Discussion, Points ouverts, Prochaine réunion. En-tête au logo de LinTO Studio, pied de
page « LinTO — Open source ». Les noms du dossier et des fichiers sont en français (compte en français ; ils restent en
français quand l'interface du Drive passe en anglais).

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

## Libellés relevés le 2026-11-28 (lecture seule, noms accessibles et textes affichés)

Twake Visio (langue de Visio en français, puis en anglais) :

| Écran | fr | en |
|---|---|---|
| Accueil › Créer une réunion | Démarrer une réunion instantanée · Créer une réunion pour une date ultérieure | Start an instant meeting · Create a meeting for a later date |
| Fenêtre de la réunion pour plus tard | Vos informations de connexion ; bouton du lien « Copier les informations » ; « Cette réunion est permanente et peut être réutilisée. » ; « Les personnes disposant de ce lien n'ont pas besoin de votre autorisation pour rejoindre cette réunion. » | Your connection details ; Copy information ; This meeting is permanent and can be reused. ; People with this link do not need your permission to join this meeting. |
| Barre de la réunion | Afficher l'admin · Afficher les outils de réunion · Plus d'options | Open admin · Show more tools · More Options |
| Panneau de l'admin | Commandes de l'organisateur › Modération de la réunion ; Accès à la réunion › Type d'accès à la réunion : Ouvrir, Ouvrir aux personnes de confiance, Restreindre ; Permissions d'enregistrement | Host settings › Meeting Moderation ; Room access › Meeting access types: Open, Open to trusted people, Restricted ; Recording Permissions |
| Transcription en cours | bandeau « Enregistrement en cours » ; Arrêter de transcrire la réunion ; après l'arrêt : « Nous finalisons votre enregistrement ! Vous recevrez un e-mail à … dès que la transcription sera prête. » | Recording in progress ; Stop transcribing the meeting |
| Plus d'options › Paramètres | onglet Transcription › Langue de la réunion | Transcription tab › Meeting language |

Twake Calendar (compte en français, puis en anglais) :

| Écran | fr | en |
|---|---|---|
| Fenêtre Créer | « Développer » (icône, en haut) et « Plus d'options » (texte, en bas) : tous deux affichent le formulaire complet ; Ajouter une visioconférence ; Enregistrer | Expand ; More options ; Add Visio conference ; Save |
| Ligne Visioconférence, une fois ajoutée | Rejoindre la visioconférence · Copier le lien de la réunion · Supprimer la visioconférence | Join Visio conference · Copy meeting link · Remove video conference |
| Rendez-vous ouvert | Modifier l'événement · Supprimer l'événement · Rejoindre la visioconférence · Copier le lien de la réunion | Edit event · Delete event · Join the video conference · Copy meeting link |
