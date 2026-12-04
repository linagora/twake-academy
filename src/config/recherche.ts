/** Termes employés par les collaborateurs pour retrouver des guides existants. */
const termes: Record<string, string> = {
	'modules/mail': 'mail email e-mail courriel messagerie',
	'modules/chat': 'chat discussion conversation salon message',
	'modules/visio': 'visio visioconférence visoconférence réunion vidéo appel vidéo comment rejoindre une réunion participer à une réunion',
	'modules/drive': 'drive fichiers stockage documents',
	'modules/bureautique': 'office onlyoffice bureautique word excel documents collaboratifs',
	'modules/contacts': 'contacts collègues carnet adresses',
	'modules/agenda': 'calendar calandar calendrier agenda rendez-vous',
	'modules/notes': 'notes prise de notes',
	'modules/docs': 'Docs',
	'modules/mail/rediger-repondre-transferer': 'comment envoyer un mail envoyer un message courriel email écrire',
	'modules/chat/discuter-par-equipe': 'envoyer un message discussion conversation',
	'modules/drive/partager-dossier': 'comment partager un fichier partager un document dossier',
	'modules/drive/retrouver-fichier': 'retrouver mes fichiers documents chercher fichier',
	'modules/bureautique/coediter': 'comment modifier un document modifier un fichier word excel',
	'modules/contacts/rechercher-contact': 'comment retrouver un collègue trouver chercher contact personne',
	'modules/agenda/creer-rendez-vous': 'créer un rendez-vous ajouter calendrier agenda',
	'guides/salon-crise': 'comment rejoindre le salon de crise rejoindre un salon chat discussion',
	'guides/assistance': 'comment contacter l’assistance aide problème de connexion connextion mot de passe oublié',
	'connexion': 'connexion se connecter twake rescue franceconnect franceconnect+ identification identifiant mot de passe',
};

export function termesRecherche(locale: string, path: string): string | undefined {
	return locale === 'fr' ? termes[path] : undefined;
}
