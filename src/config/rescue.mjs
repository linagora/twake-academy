/** Rubriques retirées de Rescue. Les sources restent dans le dépôt. */
const rubriquesRetirees = new Set(['deployer', 'nouveautes', 'avant-vente', 'projets', 'contribuer', 'technologie', 'securite', 'administration']);

export function pageRescue(id) {
	const [, section, module] = id.split('/');
	return !rubriquesRetirees.has(section) && !(section === 'modules' && module === 'bigbluebutton');
}
