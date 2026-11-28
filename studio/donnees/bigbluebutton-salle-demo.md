# Salle de démo de BigBlueButton

BigBlueButton s'ouvre depuis l'accueil Twake (application « BBB ») : c'est le Greenlight de LINAGORA,
`https://bbb.linagora.com/`, connecté au SSO. Captures du 2026-11-28 (accord de Michel) : rien n'est gardé dans le compte.

Pour chaque série (FR puis EN) :

1. Connexion : **S'identifier** / **Sign in**. À la toute première connexion, le SSO a demandé le consentement « L'application
   BbB voudrait : connaître votre identité, votre adresse électronique, vos informations personnelles » : accepté le
   2026-11-28, ce qui a créé le compte Greenlight de Michel (avec sa salle par défaut « Michel-Marie MAUDET's Room »,
   laissée telle quelle). Le consentement se retire dans le portail du SSO.
2. Langue de Greenlight : propre au compte Greenlight (**Profile › Language**), anglais à la création. Pour la série
   française, passée en « Français », puis remise en « English » à la fin, avec vérification.
3. Salle « Démo Academy » / « Academy demo » créée (**+ Nouvelle salle**), présentation de démo déposée dans l'onglet
   **Documents** / **Presentation** : le PDF de « Présentation du projet Horizon.pptx » / « Horizon project
   presentation.pptx » du dossier de démo du Drive (voir `drive-dossier-demo.md`), converti avec LibreOffice.
4. Réunion avec Michel seul, **Écoute seule**, webcam factice (`visio-camera.md`, options `camera_factice`). La liste
   **Caméra** de la fenêtre de la webcam affiche le chemin local du fichier : la rendre transparente avant la capture.
   Salles pour les groupes de travail créées avec **Autoriser les participants à choisir…** (sans cela, **Créer** reste
   grisé tant qu'aucun participant n'est placé dans chaque salle).
5. Remise en état : fermer les fenêtres ouvertes, **Mettre fin à la réunion pour tous les utilisateurs**, langue
   remise en anglais, salle supprimée (**Paramètres › Supprimer une salle** / **Settings › Delete Room**), puis absence
   de la salle vérifiée dans la liste.

## Compte de démo

Vidéos du 2026-11-28 (`scenarios/bigbluebutton/premiers-pas.yml`, `scenarios/bigbluebutton/animer-un-webinar.yml`) :

- Compte Greenlight du compte de démo créé à sa première connexion (consentement « BbB » accepté par
  `STUDIO_COMPTE=demo npm run login`), avec sa salle par défaut « twake academy's Room » (nom venu de l'annuaire, en
  lecture seule dans Greenlight) : jamais renommée. « Premiers pas » y tient sa réunion, terminée pour tous à la fin.
- Langue de Greenlight : « English » à la création ; passée en « Français » pour les prises françaises, en « English »
  pour les anglaises (**Profil › Langue › Mettre à jour**), puis remise en « Français » à la fin des séries. La réunion
  (client HTML5, même hôte) s'affiche dans la même langue. Le garde-fou de langue reconnaît les deux (`lib/langue.mjs`).
- Présentation du webinar : les PDF « Présentation du projet Horizon.pdf » / « Horizon project presentation.pdf »
  (ci-dessus), posés hors dépôt dans `studio/out/bigbluebutton/`, déposés par le geste `deposer`.
- Le webinar crée la salle « Démo Academy » / « Academy demo », la supprime (**Paramètres › Supprimer une salle**) et
  contrôle son absence ; les deux scénarios contrôlent qu'aucun enregistrement n'existe (onglet **Enregistrements**,
  « Vous n'avez pas encore d'enregistrements! »). **Commencer l'enregistrement** n'est jamais cliqué.
