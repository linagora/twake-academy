# Agendas de démo de Twake Calendar

Créés le 2026-11-21 dans le compte de Michel (accord du jour), pour la vidéo « Premiers pas avec Twake Calendar ».
Agendas créés par l'interface de Twake Calendar (visibilité des nouveaux événements : « Vous ») ; rendez-vous ajoutés
par CalDAV avec le jeton de l'application (le serveur MCP Agenda et contacts ne voit pas ces agendas).
**Aucun participant** : aucune invitation n'est partie. Événements privés (`CLASS:PRIVATE`), UID `academy-demo-<langue>-<n>@example.com`.

| Langue | Agenda | Identifiant CalDAV |
|---|---|---|
| fr | « Démo Academy » | `324d7013-e6fa-4c1d-b8b8-dcfcb141522f` |
| en | « Academy demo » | `6583341f-e4d5-4fa9-be7f-660158f14fd0` |

Rendez-vous, semaine du 30 novembre 2026 (heure de Paris) :

| Jour | Heure | fr | en | Lieu |
|---|---|---|---|---|
| lun. 30/11 | 09:30–10:30 | Point d'équipe hebdomadaire | Weekly team meeting | Salle Atlas / Atlas room |
| mar. 01/12 | 10:00–11:30 | Comité de pilotage du projet Horizon | Horizon project steering committee | Twake Visio |
| mer. 02/12 | 14:00–15:00 | Atelier utilisateurs | User workshop | Salle Orion / Orion room |
| jeu. 03/12 | 12:30–14:00 | Déjeuner d'équipe | Team lunch | — |
| ven. 04/12 | 09:00–12:00 | Formation Twake.ai | Twake.ai training | Salle Atlas / Atlas room |

Pendant le tournage, les agendas « Michel-Marie MAUDET », « Studio - Villa » et l'agenda de démo de l'autre langue sont
décochés puis recochés ; l'agenda principal passe toujours en dernier (l'application ignore le clic qui le suit).

Retrait : supprimer les deux agendas dans Twake Calendar (menu « Plus d'options » de chaque agenda), ce qui supprime leurs rendez-vous.

## Compte de démo

Créés le 2026-11-28 dans le compte de démo (`STUDIO_COMPTE=demo`), mêmes noms et mêmes rendez-vous, aucun participant.
L'agenda principal s'y appelle « Mon calendrier ».

| Langue | Agenda | Identifiant CalDAV |
|---|---|---|
| fr | « Démo Academy » | `43b4cbbe-efaa-4f14-a1fc-1162e276170f` |
| en | « Academy demo » | `e8bc6b3b-3537-4788-abba-7473a2f59fac` |

Recréer : sous le verrou du compte de démo, créer chaque agenda dans Twake Calendar (« Ajouter un nouveau calendrier
personnel », couleur `#AFCBEF`, visibilité « Vous »), puis déposer chaque rendez-vous par CalDAV (`PUT
<agenda>/<UID>.ics`, `If-None-Match: *`, jeton `Authorization` relevé sur les requêtes `/dav/calendars/` de
l'application), sans `ATTENDEE` ni `ORGANIZER`. Reporter les identifiants dans `DONNEES_DEMO` (`lib/compte.mjs`).
Vérifié le 2026-11-28 : `STUDIO_COMPTE=demo npm run apercu -- agenda --vue apercu-web.png --langue fr` montre la semaine de démo.
