# Notes de démo de Twake Notes

Créées le 2026-11-28 dans le Drive de Michel (accord du jour : données de démo durables), pour la page « Créer une
note » et la page du module Notes. Créées par l'interface (Twake Drive › Créer › Note, dans le dossier de démo), puis
remplies au clavier. Aucun partage, aucun lien. À garder.

| Langue | Note | Dossier | Identifiant |
|---|---|---|---|
| fr | `Démo Academy.cozy-note` | `/Démo Academy` | `01a22115-5ac3-7ee0-b6d8-d1bd6cd829c1` |
| en | `Academy demo.cozy-note` | `/Academy demo` | `01a2211b-b8fd-7ee0-af06-45c4f89247e4` |

Contenu : le titre « Démo Academy » / « Academy demo », un titre de section « Atelier de lancement du projet Horizon » /
« Horizon project kick-off workshop », une liste de trois points (objectifs, équipes, prochaines étapes) et la phrase
« Prochaine réunion : jeudi à 10 h. » / « Next meeting: Thursday at 10 am. ».

Langue : Notes suit la langue du compte Twake (`langue_compte`).

Pièges relevés :
- Le titre est envoyé au serveur à chaque frappe ; tapé d'un trait, la dernière lettre peut se perdre (fichier nommé
  « Démo Academ »). Taper le titre, attendre 3 s, puis taper la dernière lettre.
- Le serveur n'écrit le fichier (nom et contenu) que quelques minutes après la saisie : l'en-tête de la note et la
  liste du Drive montrent « Nouvelle note <date> » jusque-là.
- Dans une liste, Entrée crée déjà une puce : ne retaper `- ` qu'au premier point.
- Couper le correcteur orthographique avant une capture (`spellcheck="false"`, `::spelling-error`).
- Une première note de la même série (« Démo Academ », `01a220e7-d904-7ee0-91e9-4ef7cdfd0376`) est dans la
  corbeille du Drive.

Retrait : mettre les deux fichiers à la corbeille (interface du Drive, ou `trash_item` du MCP Twake Drive).

## Compte de démo

Les mêmes notes existent dans le Drive du compte de démo (identifiants `notes-fr` et `notes-en` de `lib/compte.mjs`),
dans les dossiers de démo `/Démo Academy` et `/Academy demo`. À garder.

Vidéos du 2026-11-28 : « Premiers pas avec Twake Notes » ouvre la note de démo sans la modifier ; « Créer une note »
(`scenarios/notes/creer-une-note.yml`) crée dans le dossier de démo une seconde note du même titre, que le Drive nomme
« Démo Academy (2).cozy-note » / « Academy demo (2).cozy-note » quelques secondes après la saisie, puis la met à la
corbeille et la supprime définitivement (menu de sa ligne › **Supprimer**, puis dans la corbeille **Supprimer
définitivement**). Le contrôle vérifie qu'il ne reste, dans le dossier de démo, que la note de démo, et qu'aucune note
n'est dans la corbeille.

Libellés anglais du Drive (relevés le 2026-11-29) : menu de la ligne **Remove**, confirmation « Delete Academy demo
(2)? » avec **Remove** ; dans la corbeille **Restore** / **Delete permanently**, confirmation **Delete permanently**.
Twake Notes met parfois plus d'une minute à s'ouvrir après **Créer › Note** : la note vide « Nouvelle note … » /
« New note … » est alors déjà dans le dossier, et la remise en état la supprime aussi.
