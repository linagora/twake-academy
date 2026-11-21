// Personnes proposées par le simulateur de SSO (prototype, jamais en production).
import { readInvites } from './content.mjs';

/** Une personne générique par client, ses personnes invitées, un collaborateur LINAGORA, une personne inconnue. */
export function personas(clients, staffGroup, invitesOf = readInvites) {
	return [
		...clients.flatMap((client) => [
			{ cle: client.id, nom: `Personne de ${client.nom.fr}`, organisation: client.nom.fr, email: `demo@${client.id}.example`, groupes: [client.groupe] },
			...invitesOf(client.id).map((person, index) => ({
				cle: `${client.id}-${index + 1}`,
				nom: person.nom,
				organisation: client.nom.fr,
				email: person.email,
				groupes: [client.groupe],
			})),
		]),
		{ cle: 'linagora', nom: 'Collaborateur LINAGORA', organisation: 'LINAGORA', email: 'demo@linagora.example', groupes: [staffGroup] },
		{ cle: 'linagora-equipe', nom: 'Collaborateur LINAGORA (deux groupes)', organisation: 'LINAGORA', email: 'equipe@linagora.example', groupes: ['equipe', staffGroup] },
		{ cle: 'inconnu', nom: 'Personne inconnue', organisation: 'aucun espace', email: 'inconnu@example.org', groupes: [] },
	];
}
