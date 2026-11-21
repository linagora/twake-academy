// Personnes proposées par le simulateur de SSO (démonstration, jamais en production) : mêmes identités
// qu'oauth2-proxy — collaborateur par adresse (SSO) ou par groupe, compte client par identifiant sans adresse.
import { readInvites } from './content.mjs';

export function personas(clients, { staffGroup, staffEmailDomain }, invitesOf = readInvites) {
	return [
		...clients.flatMap((client) => [
			{ cle: client.id, nom: `Personne de ${client.nom.fr}`, organisation: client.nom.fr, utilisateur: `demo@${client.id}.example`, email: '', groupes: [], client: client.id },
			...invitesOf(client.id).map((person, index) => ({
				cle: `${client.id}-${index + 1}`,
				nom: person.nom,
				organisation: client.nom.fr,
				utilisateur: person.email.trim().toLowerCase(),
				email: '',
				groupes: [],
				client: client.id,
			})),
		]),
		{ cle: 'linagora', nom: 'Collaborateur LINAGORA', organisation: 'LINAGORA', utilisateur: 'collaborateur', email: `collaborateur@${staffEmailDomain}`, groupes: [] },
		{ cle: 'linagora-equipe', nom: 'Collaborateur LINAGORA (par groupe)', organisation: 'LINAGORA', utilisateur: 'equipe', email: '', groupes: ['equipe', staffGroup] },
		{ cle: 'inconnu', nom: 'Personne inconnue', organisation: 'aucun espace', utilisateur: 'inconnu', email: 'inconnu@example.org', groupes: [] },
	];
}

/** Table des comptes de la démonstration (même format que la table secrète de production). */
export function comptesDemo(liste) {
	return liste.filter((p) => p.client).map((p) => `"${p.utilisateur}" ${p.client};\n`).join('');
}
