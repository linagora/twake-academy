// Chemins des images et des diapos fixes → octets ({ octets, nom }), au format de genererPresentation.
// lire(chemin relatif à la racine du dépôt) → Promise<Uint8Array> : fs dans Node, fetch dans le navigateur.
export async function chargerRessources(diapos, lire) {
	const charger = async (chemin, source) => {
		try {
			return { octets: await lire(chemin), nom: chemin.split('/').pop() };
		} catch {
			throw new Error(`${source} : fichier introuvable « ${chemin} »`);
		}
	};
	return Promise.all(
		diapos.map(async (d) => {
			if (d.fichier) return { ...d, fixe: (await charger(d.fichier, d.source)).octets };
			const c = { ...d.champs };
			if (c.images) c.images = await Promise.all(c.images.map((x) => charger(x, d.source)));
			if (c.logo) c.logo = await charger(c.logo, d.source);
			if (c.photo) c.photo = await charger(c.photo, d.source);
			if (c.cartes) c.cartes = await Promise.all(c.cartes.map(async (k) => ({ ...k, icone: await charger(k.icone, d.source) })));
			return { ...d, champs: c };
		})
	);
}
