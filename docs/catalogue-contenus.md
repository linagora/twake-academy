# Catalogue des contenus à produire — pages et vidéos

Date : 2026-11-21. Demande de Michel : à partir de la V7, des tutoriels réalisés pour le Conseil national des barreaux (CNB) et d'un parcours de chaque application, recenser par module les fonctions clés à documenter et toutes les vidéos à réaliser : une vidéo « Premiers pas » par module (affichée en tête de la page du module), une vidéo de présentation générale de Twake.ai, et les guides transverses (synchronisation Outlook, mobile).

## Sources

| Source | Contenu | Limites |
|---|---|---|
| V7 (`docs/sources/presentation-twake-v7.{fr,en}.md`) | Fonctions par module, positionnement | Pas de mode opératoire |
| Tutoriels CNB, Drive de Michel : `/LINAGORA/Presentations/Twake.AI/Documentations` | Guides écrits (2023) : mot de passe applicatif, synchronisation Outlook, Thunderbird, Android, iPhone ; guides utilisateur T-Mail (33 diapos) et T-Drive (13 diapos). Vidéos : T-Mail (8), Agenda (2), Contacts (1), Mobile (3), Synchronisation Outlook, T-Drive | Interfaces de 2023 (T-Mail, ancien agenda), marque « e-Messagerie », portail et support propres au CNB : à reprendre sur Twake d'aujourd'hui, jamais à recopier tels quels |
| Dépôts publics LINAGORA (ex. `twake-contacts-frontend`) | Fonctions et technologies | — |
| Parcours des applications (studio, compte de Michel, données de démonstration) | Libellés exacts, écrans actuels | À faire : chaque ligne marquée ⓡ demande ce relevé |

Les documents CNB restent hors du dépôt (téléchargés dans `~/Downloads/Twake`, jamais commités) ; rien de propre au CNB (marque, adresses, support, comptes) ne passe dans le site.

## Réutiliser les vidéos CNB ?

Les écrans Twake des vidéos CNB datent de 2023 : T-Mail et l'ancien agenda ont changé (Twake Mail actuel = mail-ng, nouveau Twake Calendar). Recommandation : s'en servir comme **scénarios** (enchaînement des gestes, durée, points d'attention) et **retourner** avec le studio sur des données de démonstration. Seules candidates à une reprise de rushes, après contrôle image par image (adresses du domaine de test du CNB, marque « e-Messagerie », comptes réels) : les passages **dans Outlook** (CalDav Synchronizer) et dans les **réglages natifs du téléphone**, qui ne montrent pas Twake.

## Vidéo de présentation générale

| Vidéo | Contenu | Place |
|---|---|---|
| ✅ **Twake.ai en 3 minutes** (FR, EN), publiée sur YouTube le 2026-11-22 (FR rDtLBVkNoDY, EN QFVJFDMEz6w) | La suite collaborative souveraine, open source, conçue et opérée par LINAGORA (V7) ; Space comme point d'entrée ; tour rapide de Mail, Contacts, Agenda, Drive, OnlyOffice, Chat, Visio, Assistant IA ; MCP, Docs, Grist ; mobile et synchronisation ; hébergement en France | En tête de la section « Démos vidéo » de l'accueil et de la vidéothèque, et sur la page « Fonctionnalités » (tous les modules) qui la déclare ; épinglée sur la chaîne YouTube |
| ✅ **Découvrir Twake Academy** (FR, EN), publiée sur YouTube le 2026-11-30, version française refaite le 2026-12-03 (FR 6caBzXOzafM, EN CCefZfyxbso) | L'intérêt pour Twake.ai et l'ECS (centrale d'achat CANUT), ce qu'on trouve sur le site (fonctionnalités et démos, pages pratiques, guides, FAQ), puis l'accès par MCP : échange réel avec Claude Code (« Twake.ai a-t-il des applications mobiles ? ») jusqu'à la page Applications mobiles | Accueil, juste après « Twake.ai en 3 minutes », et tête de la vidéothèque |

## Guides transverses (rubrique Guides)

Prérequis commun à toutes les synchronisations : le **mot de passe applicatif**, distinct du mot de passe principal.

| Guide (page + vidéo) | Contenu | Sources | À vérifier ⓡ |
|---|---|---|---|
| Créer un mot de passe applicatif | Portail d'authentification › Comptes › Connexion à comptes › Ajouter un compte ; noter l'identifiant et le mot de passe (non réaffichables) | CNB (mode opératoire) | Adresse et libellés du portail Twake ; nombre de comptes possibles (5 chez le CNB) |
| Synchroniser Twake avec Outlook | Messagerie en IMAP (configuration manuelle, mot de passe applicatif) ; agenda et contacts avec l'extension CalDav Synchronizer (profil « Generic CalDAV/CardDAV », adresses CalDAV et CardDAV copiées dans les paramètres de l'agenda et des contacts) | CNB (guide + vidéo) | Où copier les adresses CalDAV/CardDAV dans Twake Calendar et Twake Contacts actuels ; version de CalDav Synchronizer |
| Synchroniser Twake avec Thunderbird | Compte de messagerie, puis connexion proposée de l'agenda et des carnets d'adresses | CNB | Écrans Thunderbird actuels |
| Synchroniser son téléphone Android | Agenda et contacts avec Twake Sync (autorisations, synchronisation périodique, ajout du compte) ; messagerie avec l'application Twake Mail | CNB (Twake Sync), V7 (applications natives) | Écrans de Twake Sync sur le Pixel de Michel (ADB) ; astuce « #default » comme nom d'agenda encore valable ? |
| Synchroniser son iPhone | Comptes CalDAV et CardDAV natifs ; messagerie | CNB, V7 | Application Twake Mail iOS ou compte IMAP natif |

## Par module

Légende : ✅ publié · 🎬 vidéo · 📄 page action · ⓡ relevé dans l'application nécessaire · CNB / V7 = source.

### Space
- 🎬 **Premiers pas : découvrir Twake Space** — fil et annonces, modules réunis dans un espace, partenaires invités (V7).
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur les données de démo : Créer un espace projet · Inviter un partenaire externe (fonction annoncée pour mars 2027 ; la page montre l'invitation des membres de l'organisation) · Publier une annonce ou un sondage · Rôles et droits dans un espace. Vidéos à tourner.

### Mail
- 🎬 **Premiers pas : prise en main de Twake Mail** (prévue) — l'écran, rédiger, répondre et transférer, rechercher (CNB diapos 4-10, vidéo « Rédiger, répondre, transférer ») ⓡ
- ✅ Page publiée le 2026-11-28, captures sur le compte de démo : Rédiger, répondre et transférer un e-mail (aucun envoi) ; vidéo publiée le 2026-11-29.
- ✅ Activer un message d'absence · ✅ Créer des signatures multiples · ✅ Rédiger un e-mail avec l'assistant IA
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur les données de démo : Rechercher des messages · Mettre en favori et filtrer ses messages · Organiser ses dossiers · Configurer des règles de tri · Transférer ses mails vers une autre adresse · Déléguer sa boîte aux lettres (tout le parcours, délégué = compte de démo) · Travailler dans une boîte partagée · Changer la langue de Twake Mail. Vidéos à tourner : recherche, règles de tri, transfert, délégation, boîte partagée. Vidéos de « Mettre en favori et filtrer » et « Organiser ses dossiers » publiées le 2026-12-01 ; celle de « Changer la langue » attend : le compte de démo n'a pas l'entrée « Gérer mon profil » (même cause que Chat), à retourner après la correction de l'administrateur.
- ✅ Pages publiées le 2026-11-29 (deuxième vague), captures FR et EN sur le compte de démo : Joindre et ouvrir des pièces jointes · Archiver un message ; vidéos publiées le 2026-11-30.
- ✅ Pages publiées le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Signaler un message indésirable · Classer ses messages avec des libellés. Vidéos FR et EN publiées le 2026-12-01.

### Contacts
- 🎬 **Premiers pas : découvrir Twake Contacts** ⓡ
- ✅ Page publiée le 2026-11-28, captures sur le compte de démo : Partager un carnet d'adresses (partage rempli, jamais envoyé ; ce que voit la personne invitée vient du code source de Twake Contacts ; vidéo en tournage).
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur les données de démo : Créer un contact · Importer des contacts (vCard) · Rechercher un contact. Vidéos de « Créer » et « Importer » à tourner. Vidéo de « Rechercher un contact » publiée le 2026-12-01.
- Synchronisation mobile et Outlook : voir les guides transverses.
- ✅ Pages publiées le 2026-11-29 (deuxième vague), captures FR et EN sur le compte de démo : Modifier, déplacer ou supprimer un contact ; vidéos publiées le 2026-11-30.
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Créer et gérer ses carnets d’adresses. Vidéo FR et EN publiée le 2026-12-01.

### Agenda
- 🎬 **Premiers pas : prise en main de Twake Calendar** — consulter, créer un rendez-vous (CNB + vidéo) ⓡ
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur les données de démo : Créer un rendez-vous et inviter des participants · Partager son agenda · Déléguer son agenda (délégué = compte de démo, partage validé puis retiré) · Gérer plusieurs agendas · Créer un lien de prise de rendez-vous · Options d'affichage. Vidéos à tourner (sauf Options d'affichage, sans vidéo). Vidéo d'« Options d'affichage » publiée le 2026-12-01 (réglages remis après la prise).
- ✅ Réserver une salle : page publiée sans capture (principes et libellés de Twake Calendar 1.4.1). Les salles sont masquées sur l'instance LINAGORA : Michel a écrit à l'administrateur de Twake Calendar le 2026-11-28 ; captures et vidéo quand une salle de démo sera visible.
- 🎬 Synchroniser avec Outlook et Thunderbird (prévue) : renvoie aux guides transverses.
- ✅ Pages publiées le 2026-11-29 (deuxième vague), captures FR et EN sur le compte de démo : Répéter un rendez-vous et programmer un rappel ; vidéos publiées le 2026-11-30.
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Modifier, déplacer ou supprimer un rendez-vous. Vidéo FR et EN publiée le 2026-12-01. Candidat pour une prochaine vague : importer un fichier .ics.

### Drive
- 🎬 **Premiers pas : prise en main de Twake Drive** — Mon disque, ajouter des fichiers, Partagés avec moi, corbeille (CNB + vidéo) ⓡ
- ✅ Page publiée le 2026-11-28, captures sur le compte de démo : Importer et organiser ses fichiers (vidéo publiée le 2026-11-29).
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur les données de démo : Partager un dossier et y laisser déposer des documents · Partager un fichier par lien sécurisé · Retrouver un fichier supprimé · Retrouver une version précédente. Vidéos à tourner (sauf la corbeille, sans vidéo). Vidéo de la corbeille publiée le 2026-12-01 (restauration filmée, corbeille jamais vidée).
- 📄 Synchroniser ses fichiers sur l'ordinateur (Twake Desktop) : page écrite, en brouillon jusqu'aux captures de la séance sur le Mac (écran de connexion, choix du dossier, panneau en anglais).
- ✅ Pages publiées le 2026-11-29 (deuxième vague), captures FR et EN sur le compte de démo : Retrouver un fichier (recherche, Récents, favoris, Partages) ; vidéos publiées le 2026-11-30.
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Télécharger des fichiers ou un dossier. Vidéo FR et EN publiée le 2026-12-01. Pas de drive partagé ni d'aperçu dans le Drive (un double clic ouvre le fichier dans OnlyOffice).

### OnlyOffice
- 🎬 **Premiers pas : créer et modifier un document dans le Drive** ⓡ
- ✅ Pages publiées le 2026-11-28 : Coéditer un document à plusieurs · Résumer un document avec Scribe · Travailler sur l'ordinateur avec OnlyOffice Desktop (captures Mac existantes ; la version anglaise attend la séance sur le Mac). Vidéos à tourner.
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Exporter un document en PDF. Vidéo FR et EN publiée le 2026-12-01.

### Chat
- 🎬 **Premiers pas : découvrir Twake Chat** ⓡ
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur les données de démo : Discuter par équipe ou par projet · Créer un salon et inviter des membres · Réagir, répondre et créer un fil · Partager un fichier du Drive · Écrire avec Scribe. Vidéos à tourner (sauf Créer un salon, sans vidéo au tableau). Vidéo de « Créer un salon » publiée le 2026-12-01 (formulaire seulement, aucun salon créé ni invitation envoyée).
- 📄 Chat sur mobile : page écrite, en brouillon jusqu'aux captures de la séance Pixel.
- ✅ Pages publiées le 2026-11-29 (deuxième vague), captures FR et EN sur le compte de démo : Épingler un message et rechercher dans une conversation ; vidéos publiées le 2026-11-30.
- ✅ Pages publiées le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Modifier ou supprimer un message · Régler ses notifications et mettre une conversation en sourdine. Vidéos FR et EN publiées le 2026-12-01.

### Visio
- 🎬 **Premiers pas : lancer une réunion depuis le navigateur** (prévue) ⓡ
- ✅ Pages publiées le 2026-11-28, captures FR et EN : Obtenir le compte rendu IA d'une réunion (une transcription réelle, Michel seul, micro factice : document LinTO Studio puis dossier `_Reunions` du Drive) · Planifier une réunion · Flouter ou remplacer son arrière-plan. Vidéos à tourner.
- Les webinars avec sous-groupes ne sont pas dans Visio mais dans BigBlueButton (Michel, 2026-11-28) : voir ce module.
- ✅ Pages publiées le 2026-11-29 (deuxième vague), captures FR et EN sur le compte de démo : Partager son écran · Discuter et réagir pendant une réunion ; vidéos publiées le 2026-11-30.
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Inviter des participants à une réunion (liens de salle floutés). Vidéo FR et EN publiée le 2026-12-01.

### Assistant IA
- 🎬 **Premiers pas : résumer et rédiger avec l'assistant IA** (prévue) ⓡ
- ✅ Dans Mail : rédiger un e-mail · ✅ Pages publiées le 2026-11-28 : Résumer et rédiger avec l'IA · Créer son propre assistant. Vidéos à tourner.
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Interroger les fichiers de son Drive (l'assistant n'a pas de bouton pour joindre un document ; il répond à partir du Drive). Vidéo FR et EN publiée le 2026-12-01.

### BigBlueButton
- Module ajouté le 2026-11-28 (Michel : les webinars avec sous-groupes de la diapo 26 de la V7 se font avec BigBlueButton, intégré à Twake.ai ; « BBB » dans le lanceur, bbb.linagora.com). ✅ Page module et page « Animer un webinar avec sous-groupes ». 🎬 Premiers pas et webinar à tourner. Pas d'application mobile.

### Twake Notes
- Module ajouté le 2026-11-28 (oublié jusque-là ; distinct de Docs, La Suite numérique). ✅ Page module et page « Créer une note ». Notes de démo « Démo Academy » / « Academy demo » gardées dans le Drive. 🎬 Premiers pas et Créer une note à tourner. Pas d'application mobile.

### MCP
- ✅ **Premiers pas avec MCP Twake.ai** (schéma animé, publiée le 2026-11-22, puis republiée le même jour avec « MCP » épelé dans la voix) — une commande, six serveurs, tous les grands agents, une connexion sans secret, approbation de chaque écriture et par lot (V7)

### Bridge Microsoft Teams
- ✅ Rubrique créée le 2026-12-28 (page module FR et EN), avec les trois pages publiées le même jour, écrites le 2026-12-26, captures FR et EN sur un banc local, hors studio (voir `DECISIONS.md`) : Discuter avec un utilisateur de Microsoft Teams · Créer un groupe avec des utilisateurs de Microsoft Teams · Administrer la passerelle Microsoft Teams (tenants, liste d'autorisation, permissions, rôles, fin d'un accès). Aucune vidéo prévue. Quand la section du tableau de bord portera partout le nom « Bridge Microsoft Teams », retirer la parenthèse qui donne l'ancien nom.

### Docs
- 🎬 **Premiers pas : créer une note Docs dans le Drive** ⓡ
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur le compte de démo : Créer une note Docs depuis le Drive · Exporter une note en .docx ou en .pdf (vidéos déplacées depuis la page module, à tourner).
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Mettre en forme une note avec les blocs. Vidéo FR et EN publiée le 2026-12-01.

### Grist
- 🎬 **Premiers pas : créer un tableur Grist dans le Drive** ⓡ
- ✅ Pages publiées le 2026-11-28, captures FR et EN sur le compte de démo : Ajouter des pages et des vues · Configurer une colonne à choix (vidéos déplacées depuis la page module, à tourner).
- ✅ Page publiée le 2026-11-30 (troisième vague), captures FR et EN sur le compte de démo : Trier et filtrer un tableau (affichage seulement, rien n'est enregistré). Vidéo FR et EN publiée le 2026-12-01.

### Signature, Softphonie
- « Bientôt disponible » : pas de vidéo avant leur disponibilité.
- L'entrée **Signer** du menu des fichiers du Drive, visible sur le compte de démo, n'est pas encore la signature électronique (Michel, 2026-12-01) : la page Signature reste « Bientôt disponible », aucune page ni vidéo ne montre cette entrée.

### Sécurité et Administration
- ✅ Publiées le 2026-11-28, pages de référence sans mode opératoire (aucun accès administrateur), FR et EN : Sécurité (hébergement et certifications, authentification et accès, chiffrement, protection des données et RGPD, attaques et incidents, disponibilité et sauvegardes) et Administration (organisation et domaines, utilisateurs et équipes, administration de la messagerie, partages et traçabilité). Sources : V7, pages du site, business.support.twake.app, dépôts publics (tmail-backend, Twake Mail Admin, WebAdmin Proxy, Open Bastion), mémoire technique ECS (faits marqués « dans l'offre ECS »). Restent `[À COMPLÉTER]` : hébergeurs du SaaS hors ECS, sous-traitance (art. 28), boîtes chiffrées dans le SaaS, Open Bastion en production, audits des autres modules, journal des actions d'administration, captures de Twake Mail Admin.
- 📄 Pages pratiques à faire avec un compte administrateur ⓡ : créer et inviter un utilisateur, changer un rôle, bloquer ou supprimer un membre, transférer la propriété, créer une équipe ; vérifier le domaine de l'organisation, configurer le domaine de messagerie (MX, SPF, DKIM, DMARC) et celui du chat ; Twake Mail Admin (quota, alias, boîte d'équipe, salle, message d'absence pour un utilisateur, restauration de mails, profil d'administrateur de domaine) ; partages du Drive, double authentification et règles d'accès dans LemonLDAP::NG, journal des actions.

## Fonctionnalités illustrées et vidéos prévues (relevé du 2026-11-21)

Chaque page module a désormais une section « Les fonctionnalités » / « Features » : 3 à 5 fonctions relevées dans l'application, chacune avec sa capture sur données de démo (`fonction-*.png`, studio `npm run apercu`, FR et EN). Les vidéos prévues sont dans le frontmatter des pages (`youtube: A_COMPLETER`, « Bientôt disponible »).

| Module | Fonctions illustrées | Vidéos (✅ tournée · 🎬 prévue) | Nombre |
|---|---|---|---|
| Mail | Recherche avancée · Règles de tri · Transfert · Délégation · Préférences (+ 3 pages action) | ✅ Premiers pas · ✅ Déléguer sa boîte aux lettres · ✅ Configurer des règles de tri · ✅ Travailler dans une boîte partagée · ✅ Rechercher dans ses messages · ✅ Transférer ses mails vers une autre adresse (+ les 3 vidéos des pages action) | 6 |
| Drive | Créer et importer · Partager avec des personnes · Partager par lien (date limite, mot de passe) · Organiser · Versions | ✅ Premiers pas · ✅ Partager par lien sécurisé · 🎬 Synchroniser ses fichiers sur PC · ✅ Partager un dossier avec des personnes · ✅ Retrouver une version précédente | 5 |
| Contacts | Fiche (e-mail, chat, événement) · Créer un contact · Partager un carnet · Importer (vCard, sans capture) | ✅ Premiers pas · ✅ Créer un contact · ✅ Partager un carnet d'adresses · ✅ Importer des contacts | 4 |
| Agenda | Rendez-vous complet · Plusieurs agendas · Partager et synchroniser (CalDAV, .ics) · Liens de prise de rendez-vous · Paramètres d'affichage | ✅ Premiers pas · ✅ Gérer plusieurs agendas · 🎬 Synchroniser avec Outlook et Thunderbird · 🎬 Réserver une salle · ✅ Créer un rendez-vous et inviter des participants · ✅ Partager son agenda · ✅ Créer un lien de prise de rendez-vous · ✅ Déléguer son agenda | 8 |
| Space | Publier (sondage, annonce, formulaire…) · Accueil de l'espace · Inviter des membres · Créer un espace | ✅ Premiers pas · ✅ Créer un espace projet · 🎬 Inviter un partenaire externe · ✅ Publier une annonce ou un sondage · ✅ Rôles et droits dans un espace | 5 |
| Chat | Créer une conversation (groupe, fil, espace, diffusion) · Actions sur un message · Fichier du Drive et sondage · Scribe | ✅ Premiers pas · ✅ Discuter par équipe ou projet · ✅ Réagir, répondre et créer un thread · 🎬 Partager un fichier du Drive · 🎬 Écrire avec Scribe (ces deux-là attendent un admin : sur le compte de démo, Twake Chat cherche le serveur `twake-academy` au lieu de `twakeacademy`) | 5 |
| Visio | Créer une réunion (instantanée, planifiée) · Arrière-plans et effets · Outils de réunion (transcription, enregistrement) · Échanges pendant la réunion | ✅ Premiers pas · ✅ Compte rendu IA d'une réunion · ✅ Planifier une réunion · ✅ Flouter ou remplacer son arrière-plan (« Lancer une réunion depuis le navigateur » retirée : c'est la vidéo Premiers pas ; le webinar passe dans BigBlueButton) | 4 |
| OnlyOffice | Tableur et présentations · Coédition et révision (onglet Collaboration) · Scribe (capture ajoutée dans sa section) | ✅ Premiers pas · ✅ Coéditer un document à plusieurs · ✅ Résumer un document avec Scribe · 🎬 Travailler sur l'ordinateur avec OnlyOffice Desktop | 4 |
| Assistant IA | L'assistant · Créer ses propres assistants · Scribe dans les éditeurs · Transcript dans Visio | ✅ Premiers pas · ✅ Résumer et rédiger avec l'IA · ✅ Créer son propre assistant (la vidéo MCP passe sur la page MCP) | 3 |
| Docs | Créer une note depuis le Drive · Partager et télécharger (.docx, .pdf) · Épingler, copier en Markdown ou HTML | ✅ Premiers pas · ✅ Créer une note Docs depuis le Drive · ✅ Exporter une note en .docx ou en .pdf | 3 |
| Grist | Ajouter pages, vues et tables · Typer ses colonnes · Historique du document | ✅ Premiers pas · ✅ Ajouter des pages et des vues · ✅ Configurer une colonne à choix | 3 |
| MCP | (page déjà illustrée) | ✅ Premiers pas avec MCP Twake.ai (schéma animé) · ✅ Un agent IA qui agit dans Twake : démonstration avec Hermes (enregistrement d'écran) | 2 |

Total : 52 vidéos de module, dont les 12 « Premiers pas », publiées sur YouTube en FR et en EN (2026-11-22) ; 40 restent à produire, en FR et en EN. S'y ajoutent les 3 vidéos des pages action de Mail et la présentation générale (publiées), et les 5 guides transverses.

Non capturées faute de données de démo sûres : la recherche de Drive (résultats réels), la liste des assistants de Twake AI (un nom de client), la fenêtre de partage de Docs (adresse de Michel).

## Volume

| Type | Nombre |
|---|---|
| Vidéo de présentation générale | 1 |
| Vidéos « Premiers pas » | 12 (tous les modules sauf Signature et Softphonie) |
| Guides transverses (page + vidéo) | 5 |
| Pages action à écrire (avec vidéo pour la plupart) | environ 30 |
| Déjà publiées | 3 pages action (Mail), les 12 « Premiers pas » et la présentation générale, en FR et en EN |

Chaque vidéo existe en français et en anglais (voix FR de Michel, voix EN Gradium Garrett).

## Ordre proposé

1. **Parcours des applications** (lecture seule, studio) : relever écrans et libellés actuels de chaque module ⓡ, et l'adresse du portail des mots de passe applicatifs.
2. **Guides de synchronisation** (Outlook, Android, iPhone, mot de passe applicatif) : forte demande, sources CNB complètes.
3. **Vidéos « Premiers pas »** des modules les plus utilisés : Mail, Agenda, Drive, Contacts, Space, Chat, Visio.
4. **Vidéo de présentation générale**, une fois les « Premiers pas » tournés (on en réutilise les plans).
5. Les pages action restantes, module par module.
