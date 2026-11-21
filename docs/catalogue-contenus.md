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
| **Twake.ai en 3 minutes** (FR, EN) | La suite collaborative souveraine, open source, conçue et opérée par LINAGORA (V7) ; Space comme point d'entrée ; tour rapide de Mail, Contacts, Agenda, Drive, OnlyOffice, Chat, Visio, Assistant IA ; MCP, Docs, Grist ; mobile et synchronisation ; hébergement en France | En tête de la section « Démos vidéo » de l'accueil et de la vidéothèque ; épinglée sur la chaîne YouTube |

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
- 📄🎬 Créer un espace projet (prévue) · Inviter un partenaire externe (prévue) · Publier une annonce ou un sondage (V7) · Rôles et droits dans un espace (V7) ⓡ

### Mail
- 🎬 **Premiers pas : prise en main de Twake Mail** (prévue) — l'écran, rédiger, répondre et transférer, rechercher (CNB diapos 4-10, vidéo « Rédiger, répondre, transférer ») ⓡ
- ✅ Activer un message d'absence · ✅ Créer des signatures multiples · ✅ Rédiger un e-mail avec l'assistant IA
- 📄🎬 Rechercher des messages (recherche multicritère, filtres pièces jointes et dates — CNB) ⓡ
- 📄🎬 Organiser ses dossiers (créer, déplacer, renommer, masquer — CNB + vidéo) ⓡ
- 📄🎬 Configurer des règles de tri (prévue — CNB + vidéo) ⓡ
- 📄🎬 Favoris et filtres (CNB + vidéo) ⓡ
- 📄🎬 Transférer ses mails vers une autre adresse (CNB + vidéo) ⓡ
- 📄 Changer la langue (CNB + vidéo ; le Mail suit la langue du compte Twake) ⓡ
- 📄🎬 Déléguer sa boîte aux lettres (prévue — V7) ⓡ · Travailler dans une boîte partagée (prévue — V7) ⓡ

### Contacts
- 🎬 **Premiers pas : découvrir Twake Contacts** ⓡ
- 📄🎬 Créer un contact (CNB + vidéo) ⓡ · Importer des contacts (vCard — dépôt public) ⓡ · Rechercher un contact ⓡ
- Synchronisation mobile et Outlook : voir les guides transverses.

### Agenda
- 🎬 **Premiers pas : prise en main de Twake Calendar** — consulter, créer un rendez-vous (CNB + vidéo) ⓡ
- 📄🎬 Créer un rendez-vous et inviter des participants (CNB + vidéo) ⓡ
- 📄🎬 Partager ou déléguer son agenda (CNB + vidéo) ⓡ
- 📄🎬 Gérer plusieurs agendas (prévue — CNB « Gestion des calendriers ») ⓡ
- 📄🎬 Réserver une salle (prévue — V7) ⓡ
- 📄 Options d'affichage (jours non ouvrés… — CNB) ⓡ
- 🎬 Synchroniser avec Outlook et Thunderbird (prévue) : renvoie aux guides transverses.

### Drive
- 🎬 **Premiers pas : prise en main de Twake Drive** — Mon disque, ajouter des fichiers, Partagés avec moi, corbeille (CNB + vidéo) ⓡ
- 📄🎬 Partager un dossier et y laisser déposer des documents (écriture, lien pour un interlocuteur externe — CNB diapos 9-12) ⓡ
- 📄🎬 Partager par lien sécurisé (prévue) ⓡ
- 📄🎬 Synchroniser ses fichiers sur l'ordinateur (prévue — Twake Desktop, captures déjà faites sur le Mac de Michel)
- 📄 Retrouver un fichier supprimé (corbeille — CNB) ⓡ

### OnlyOffice
- 🎬 **Premiers pas : créer et modifier un document dans le Drive** ⓡ
- 📄🎬 Coéditer un document à plusieurs (prévue) ⓡ · Travailler sur l'ordinateur avec OnlyOffice Desktop (page existante) ⓡ

### Chat
- 🎬 **Premiers pas : découvrir Twake Chat** ⓡ
- 📄🎬 Discuter par équipe ou par projet (prévue) ⓡ · Créer un salon et inviter ⓡ · Chat sur mobile (V7 : application native) ⓡ

### Visio
- 🎬 **Premiers pas : lancer une réunion depuis le navigateur** (prévue) ⓡ
- 📄🎬 Compte rendu IA d'une réunion (prévue — V7) ⓡ · Animer un webinar avec sous-groupes (prévue — V7) ⓡ

### Assistant IA
- 🎬 **Premiers pas : résumer et rédiger avec l'assistant IA** (prévue) ⓡ
- ✅ Dans Mail : rédiger un e-mail · 📄🎬 autres usages à confirmer avec la V7 (outils cités : Scribe, Assistant, Transcript, n8n — liste à faire trancher, voir la spec de la présentation) ⓡ

### MCP
- 🎬 **Premiers pas : Twake dans vos agents IA** (aujourd'hui prévue sur la page IA, à déplacer ici) — une commande, six serveurs, approbation de chaque écriture (V7)

### Docs
- 🎬 **Premiers pas : créer une note Docs dans le Drive** ⓡ

### Grist
- 🎬 **Premiers pas : créer un tableur Grist dans le Drive** ⓡ

### Signature, Softphonie
- « Bientôt disponible » : pas de vidéo avant leur disponibilité.

## Volume

| Type | Nombre |
|---|---|
| Vidéo de présentation générale | 1 |
| Vidéos « Premiers pas » | 12 (tous les modules sauf Signature et Softphonie) |
| Guides transverses (page + vidéo) | 5 |
| Pages action à écrire (avec vidéo pour la plupart) | environ 30 |
| Déjà publiées | 3 (Mail) |

Chaque vidéo existe en français et en anglais (voix FR de Michel, voix EN Gradium Garrett).

## Ordre proposé

1. **Parcours des applications** (lecture seule, studio) : relever écrans et libellés actuels de chaque module ⓡ, et l'adresse du portail des mots de passe applicatifs.
2. **Guides de synchronisation** (Outlook, Android, iPhone, mot de passe applicatif) : forte demande, sources CNB complètes.
3. **Vidéos « Premiers pas »** des modules les plus utilisés : Mail, Agenda, Drive, Contacts, Space, Chat, Visio.
4. **Vidéo de présentation générale**, une fois les « Premiers pas » tournés (on en réutilise les plans).
5. Les pages action restantes, module par module.
