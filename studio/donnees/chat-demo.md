# Salons de démo de Twake Chat

Créés le 2026-11-21 dans le compte de Michel (accord du jour) par le serveur MCP Twake Chat, pour la vidéo
« Premiers pas avec Twake Chat ». Salons privés, **non chiffrés** (le navigateur du studio n'a pas les clés des
messages envoyés par le serveur MCP), Michel seul membre, aucune invitation.

| Langue | Salon | Identifiant Matrix |
|---|---|---|
| fr | « Projet Horizon (démo) » | `!HKymuVvyRIPNYseidb:linagora.com` |
| en | « Horizon project (demo) » | `!sLCpsGIzOAyOmWXMcK:linagora.com` |

Quatre messages fictifs de Michel dans chaque salon : accueil, compte rendu dans le Drive, rappel du comité de pilotage,
ordre du jour (liste à puces).

Retrait : quitter puis oublier les deux salons dans Twake Chat (menu du salon), ou `leave_room` du MCP Twake Chat.

## Compte de démo

Créés le 2026-11-28 dans le compte de démo par l'API Matrix (`createRoom`, `preset: private_chat`, sans invitation ;
puis `send`), avec le jeton de Twake Chat relevé sur ses requêtes. Mêmes noms, mêmes quatre messages (le dernier en
HTML : titre en gras, liste à puces), non chiffrés, le compte de démo seul membre.

| Langue | Salon | Identifiant Matrix |
|---|---|---|
| fr | « Projet Horizon (démo) » | `!wJiyHlMVKvbUNbsxWK:linagora.com` |
| en | « Horizon project (demo) » | `!QZwXZniWqHgOEAscfg:linagora.com` |

La présentation de Twake Chat (« Personnalisez Twake Chat ») a été fermée et la mesure d'audience refusée, pour qu'elles
ne recouvrent pas les captures. Recréer : mêmes appels, vérifier ensuite que le salon n'a ni `m.room.encryption` ni autre
membre ; reporter les identifiants dans `DONNEES_DEMO` (`lib/compte.mjs`).
