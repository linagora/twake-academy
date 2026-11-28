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

## Compte de démo

Créées le 2026-11-28 dans le compte de démo, comme pour Michel : « Nouveau doc », puis titre et contenu au clavier
(`## ` pour un titre, `- ` pour une puce, deux Entrée pour sortir de la liste). Aucun partage. Docs dépose aussi un
lien `.docs-note` par document à la racine du Drive.

| Langue | Note | Identifiant |
|---|---|---|
| fr | « Projet Horizon — notes de réunion » | `225444d4-fb48-4535-b251-b95936cde309` |
| en | « Horizon project — meeting notes » | `0597d41d-4be6-4c0e-bb2a-5dac8338d677` |

Docs a sa propre session : `STUDIO_COMPTE=demo npm run login` clique « Commencer à écrire » s'il le faut. Profil Docs
en français. Recréer : les mêmes gestes ; reporter les identifiants dans `DONNEES_DEMO` (`lib/compte.mjs`).
