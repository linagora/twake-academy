# Documents de démo de Grist

Créés le 2026-11-21 dans le compte de Michel (accord du jour) par l'API de Grist (`https://grist.linagora.com/o/docs/api`),
avec la session de l'application, dans l'espace « Home ». Aucun partage.

| Langue | Document | Identifiant | Page |
|---|---|---|---|
| fr | « Démo Academy — suivi du projet Horizon » | `46rQzwsfmB9Y6fvgDL5KhM` | Suivi |
| en | « Academy demo — Horizon project tracker » | `ofFxCnqUXNz2Gh5MkhczFY` | Tracker |

Table : Tâche / Task (texte), Responsable / Owner (texte), Échéance / Due date (date), Statut / Status (choix :
À faire, En cours, Terminé / To do, In progress, Done) ; quatre lignes fictives (personnes du dossier Drive de démo).

Grist suit la langue du navigateur : rien à basculer pour la prise anglaise.

Retrait : supprimer les deux documents depuis l'accueil de Grist (menu du document › Supprimer), puis vider la corbeille de Grist.

## Compte de démo

Créés le 2026-11-28 dans le compte de démo, par la même API (dans le cadre `grist.linagora.com` de la coquille Twake),
espace « Home » : mêmes documents, mêmes colonnes, mêmes quatre lignes, page renommée et colonnes élargies (Tâche 320,
Responsable 150, Échéance 120, Statut 120). Aucun partage.

| Langue | Document | Identifiant |
|---|---|---|
| fr | « Démo Academy — suivi du projet Horizon » | `dSjfxhAUbf9rQALJYbbD69` |
| en | « Academy demo — Horizon project tracker » | `khL7vbKM9gBKdJHNPLu88Z` |

Grist ne garde pas sa session : commencer par « Se connecter » (le SSO répond sans formulaire ; la première fois, il
demande le consentement, accepté le 2026-11-28). À la première ouverture d'un document, Grist affiche une visite guidée
(« Modification des données ») à fermer avant une capture. Recréer : même script, puis reporter les identifiants dans
`DONNEES_DEMO` (`lib/compte.mjs`).
