// Plan de la présentation (presentation/plan.yml) + pages → liste ordonnée des diapos d'une langue.
import { z } from 'astro/zod';

const ref = z.string().regex(/^[a-z0-9/_-]+#[a-z0-9-]+$/, 'référence attendue : chemin/de/page#id');
const localise = z.strictObject({ fr: z.string().min(1), en: z.string().min(1) });

export const planSchema = z.strictObject({
	couverture: ref.optional(),
	parties: z
		.array(
			z.strictObject({
				id: z.string().regex(/^[a-z0-9-]+$/),
				titre: localise,
				sous_titre: localise,
				photo: z.string().regex(/^presentation\/photos\/[a-z0-9-]+\.(png|jpe?g)$/).optional(),
				diapos: z.array(ref).min(1),
			})
		)
		.min(1),
});

export function resoudrePlan({ plan, pages, langue, parties }) {
	const p = planSchema.parse(plan);
	const replis = new Set();

	const diapoDe = (cle, id) => pages.get(cle)?.diapos?.find((d) => d.id === id);
	const trouver = (reference) => {
		const [chemin, id] = reference.split('#');
		let langueSource = langue;
		let d = diapoDe(`${langue}/${chemin}`, id);
		if (!d && langue !== 'fr') {
			langueSource = 'fr';
			d = diapoDe(`fr/${chemin}`, id);
			if (d) replis.add(chemin);
		}
		if (!d) throw new Error(`plan.yml : diapo introuvable : ${reference}`);
		return versDiapo(d, pages.get(`${langueSource}/${chemin}`), `${langueSource}/${chemin}#${id}`);
	};

	const versDiapo = (d, page, source) => {
		const depuisPage = (c) => `${page.dossier}/${c.replace(/^\.\//, '')}`;
		const { id, gabarit, fichier, ...champs } = d;
		if (gabarit === 'fixe') return { source, gabarit, champs, fichier: depuisPage(fichier) };
		if (champs.images) champs.images = champs.images.map(depuisPage);
		if (champs.cartes) champs.cartes = champs.cartes.map((c) => ({ ...c, icone: `presentation/icones/${c.icone}.png` }));
		champs.logo = `presentation/logos/${page.module ?? 'twake-ai'}.png`;
		return { source, gabarit, champs };
	};

	if (parties) for (const id of parties) if (!p.parties.some((x) => x.id === id)) throw new Error(`partie inconnue : ${id}`);
	const choisies = parties ? p.parties.filter((x) => parties.includes(x.id)) : p.parties;

	const diapos = [];
	if (p.couverture) diapos.push(trouver(p.couverture));
	choisies.forEach((partie, i) => {
		diapos.push({
			source: `plan.yml#${partie.id}`,
			gabarit: 'intercalaire',
			champs: { numero: String(i + 1).padStart(2, '0'), titre: partie.titre[langue], sous_titre: partie.sous_titre[langue], photo: partie.photo },
		});
		for (const reference of partie.diapos) diapos.push(trouver(reference));
	});
	return { diapos, replis: [...replis] };
}
