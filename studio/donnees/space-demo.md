# Espaces de démo de Twake Space

Créés le 2026-11-21 dans le compte de Michel (accord du jour) par le serveur MCP Twake Space, pour la vidéo
« Premiers pas avec Twake Space ». Michel est le seul membre ; onglets Chat et Drive seulement (pas de boîte mail d'équipe).

| Langue | Espace | Identifiant |
|---|---|---|
| fr | « Démo Academy » | `479efd41-1a0f-4328-b7e6-fefcb3ad00ab` |
| en | « Academy demo » | `dcdc3ad5-882e-4f2a-833e-3326a9fbe52c` |

Contenu de chaque fil : une annonce épinglée (« Bienvenue dans l'espace du projet Horizon » / « Welcome to the Horizon
project space ») et un sondage (« Quel créneau pour l'atelier utilisateurs ? » / « Which slot for the user workshop? »).

Retrait : mettre les deux espaces à la corbeille (menu « Plus d'actions » de l'espace, ou `set_space_state` du MCP Twake Space).

## Compte de démo

Rien n'existe : le 2026-11-28, l'API de Twake Space répond 403 « forbidden » au compte de démo (`/api/spaces`,
`/api/settings`, `/api/notifications`), et l'accueil affiche « Vos espaces n'ont pas pu être chargés ». À recréer
quand le compte aura accès à Space : deux espaces, le compte de démo seul membre, onglets Chat et Drive, une annonce
épinglée et un sondage chacun, comme ci-dessus ; reporter les identifiants dans `DONNEES_DEMO` (`lib/compte.mjs`).
