/** Rubriques retirées de Rescue. Les sources restent dans le dépôt. */
const rubriquesRetirees = new Set(['deployer', 'nouveautes', 'avant-vente', 'projets', 'contribuer']);

export function pageRescue(id) {
	const [, section] = id.split('/');
	return !rubriquesRetirees.has(section);
}
