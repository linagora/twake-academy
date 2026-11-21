/**
 * Insère une décoration au début de chaque élément de premier niveau d'une liste HTML (rendu d'un slot Markdown),
 * sans toucher aux sous-listes. Renvoie le HTML et le nombre d'éléments décorés.
 */
export function decorerPremierNiveau(html: string, deco: (rang: number) => string): { html: string; nombre: number } {
	let profondeur = 0;
	let nombre = 0;
	const rendu = html.replace(/<(\/?)(ol|ul|li)\b[^>]*>/g, (balise, fermeture: string, nom: string) => {
		if (nom === 'li') {
			if (!fermeture && profondeur === 1) return balise + deco(nombre++);
			return balise;
		}
		profondeur += fermeture ? -1 : 1;
		return balise;
	});
	return { html: rendu, nombre };
}
