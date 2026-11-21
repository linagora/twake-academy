# Notes de démo de Docs (La Suite numérique)

Créées le 2026-11-21 dans le compte de Michel (accord du jour), pour la vidéo « Premiers pas avec Docs ».
Créées par l'interface de Docs (`https://docs.linagora.com/`, intégré à la coquille Twake), puis remplies au clavier. Aucun partage.

| Langue | Note | Identifiant |
|---|---|---|
| fr | « Projet Horizon — notes de réunion » | `55d719f7-b1ff-4e1d-82be-5b5e21a45d25` |
| en | « Horizon project — meeting notes » | `7b319bd8-b88c-4002-a6c0-30ce0575bc5d` |

Contenu : un titre « Ordre du jour » / « Agenda » avec trois puces, un titre « Décisions » / « Decisions » avec deux puces.

Langue : Docs suit la langue de son propre profil (`/api/v1.0/users/me/`, champ `language`, « fr-fr »), pas celle du
compte Twake. Pour la prise anglaise, la passer en « en-us » (PATCH `/api/v1.0/users/<id>/`), puis la remettre en « fr-fr ».

Retrait : menu « ⋯ » de chaque note dans la liste › supprimer.
