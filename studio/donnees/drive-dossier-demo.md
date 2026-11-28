# Dossier de démo de Twake Drive

Créé le 2026-11-21 dans le Drive de Michel (accord du jour), pour les aperçus de la page Drive et de sa diapo.
Fichiers fictifs générés (Word, Excel, PowerPoint, PDF), aucun partage ni lien public.

| Langue | Dossier | Identifiant |
|---|---|---|
| fr | `/Démo Academy` (sous-dossiers Projet Horizon, Communication, Ressources humaines ; 5 fichiers) | `d69acb49007102bd8f08d998aa89e4e6` |
| en | `/Academy demo` (sous-dossiers Horizon project, Communication, Human resources ; 5 fichiers) | `d69acb49007102bd8f08d998aa89f7ad` |

Retrait : mettre les deux dossiers à la corbeille (interface de Drive, ou `trash_item` du MCP Twake Drive).

Les fichiers sont produits par `drive-dossier-demo.py` (`python3 studio/donnees/drive-dossier-demo.py <dossier>`, puis
`<dossier>/fr` et `<dossier>/en`) : mêmes noms et mêmes contenus que ceux du Drive de Michel.

## Compte de démo

Créés le 2026-11-28 dans le compte de démo (instance `twakeacademy`), par l'API de fichiers de l'instance
(`POST /files/<dossier>?Type=directory|file&Name=…`, jeton de l'application Drive) : les deux dossiers, leurs trois
sous-dossiers vides et les cinq fichiers, repris de la copie locale faite le 2026-11-21 pour le Drive de Michel (pas lus
par son compte). Aucun partage ni lien. Les notes de démo de Twake Notes sont dans ces dossiers (voir plus bas).

| Langue | Dossier | Identifiant |
|---|---|---|
| fr | `/Démo Academy` | `d1ff4c8938af5391886d6d4cfa4122ff` |
| en | `/Academy demo` | `d1ff4c8938af5391886d6d4cfa412ada` |

Fichiers ouverts par les aperçus OnlyOffice (identifiants dans `DONNEES_DEMO`, `lib/compte.mjs`), en français puis en
anglais : compte rendu (`01a22183-9b72-7a50-9b60-06aeb7654ff0`, `01a22183-a698-7ee0-a25a-a730162cab2a`), budget
(`01a22183-98d7-7a50-9509-1a4dbf357493`, `01a22183-a1aa-7d71-ab6b-918329d35155`), présentation
(`01a22183-9dc6-7d71-9628-43f5c9bf7e56`, `01a22183-a408-7d71-8532-08a8383766b7`).

Fichiers et dossiers visés par les vidéos des pages pratiques (`drive/lien-securise`, `drive/partager-dossier`), dans
`DONNEES_DEMO` aussi : charte (`01a22183-9a44-7ee0-a0cd-0d0a1ef575db`, `01a22183-a2ab-7a50-b81c-e9ee4f88f1ce`), sous-dossier
Projet Horizon / Horizon project (`1d02ff9571f7dec9d6480f6f9868e8ba`, `e5ee93bc4483b946fd2665c37122f58f`). Empreintes MD5
(base64) des comptes rendus importés, que les prises ne doivent pas changer : `DIpbS3dR1pAzuDo99xNXUA==` (36 825 o),
`3/hSEUif17wcSJcnHgeF5A==` (36 784 o).

Note de démo de Twake Notes, contenu repris de la note du Drive de Michel (`notes-demo.md`, en cours de relecture sur sa
branche) : titre « Démo Academy » / « Academy demo », titre de section « Atelier de lancement du projet Horizon » /
« Horizon project kick-off workshop », trois puces (« Présenter les objectifs », « Répartir les équipes », « Fixer les
prochaines étapes » / « Present the objectives », « Split the teams », « Set the next steps ») et la phrase « Prochaine
réunion : jeudi à 10 h. » / « Next meeting: Thursday at 10 am. ». Créée par Drive › Créer › Note dans le dossier de
démo, puis saisie au clavier (titre tapé en deux temps, sinon la dernière lettre se perd) : `Démo Academy.cozy-note`
(`01a22187-d2ad-7a50-a8d2-cb2fa89dffe7`), `Academy demo.cozy-note` (`01a22188-ebf0-7a50-bb12-4145665c1f2f`).

Recréer : générer les fichiers, les importer dans les deux dossiers (interface « Importer » ou même API), créer les
notes, puis reporter les identifiants dans `DONNEES_DEMO`.
