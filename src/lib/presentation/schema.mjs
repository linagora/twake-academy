// Champ `diapos:` du frontmatter : diapos de la présentation générée portées par une page.
// Longueurs maximales : un .pptx ne mesure pas son texte, un texte trop long déborderait sans prévenir.
import { z } from 'astro/zod';

export const LIMITES = {
	titre: 70, accent: 40, surtitre: 60, sous_titre: 120, couverture_texte: 180, texte: 450, point: 140,
	legende: 40, carte_titre: 40, carte_texte: 150, encart_titre: 20, encart_valeur: 20, encart_texte: 30, notes: 3000,
};

const texte = (max) => z.string().trim().min(1).max(max);
const id = z.string().regex(/^[a-z0-9-]+$/, 'identifiant : minuscules, chiffres et tirets');
const image = z.string().regex(/^\.\/[^/]+\.(png|jpe?g)$/, 'image à côté de la page : ./nom.png ou ./nom.jpg');
const notes = texte(LIMITES.notes).optional();
const carte = z.strictObject({ icone: id, titre: texte(LIMITES.carte_titre), texte: texte(LIMITES.carte_texte) });

const couverture = z.strictObject({
	id, gabarit: z.literal('couverture'), surtitre: texte(LIMITES.surtitre), titre: texte(LIMITES.titre),
	accent: texte(LIMITES.accent), texte: texte(LIMITES.couverture_texte), notes,
});

const module = z
	.strictObject({
		id, gabarit: z.literal('module'), titre: texte(LIMITES.titre), sous_titre: texte(LIMITES.sous_titre),
		texte: texte(LIMITES.texte).optional(), points: z.array(texte(LIMITES.point)).min(1).max(5).optional(),
		images: z.tuple([image, image]), legendes: z.tuple([texte(LIMITES.legende), texte(LIMITES.legende)]),
		cartes: z.array(carte).min(3).max(4),
		encart: z.strictObject({ titre: texte(LIMITES.encart_titre), valeur: texte(LIMITES.encart_valeur), texte: texte(LIMITES.encart_texte) }).optional(),
		notes,
	})
	.refine((d) => !d.texte !== !d.points, { message: 'module : renseigner texte ou points, un seul des deux', path: ['texte'] })
	.refine((d) => !d.encart || d.cartes.length === 4, { message: 'module : l’encart n’existe qu’avec 4 cartes', path: ['encart'] });

const fixe = z.strictObject({ id, gabarit: z.literal('fixe'), fichier: z.string().regex(/^\.\/[^/]+\.pptx$/, 'diapo fixe : ./nom.pptx'), notes });

export const diapoSchema = z.discriminatedUnion('gabarit', [couverture, module, fixe]);

export const diaposSchema = z.array(diapoSchema).superRefine((liste, ctx) => {
	const vus = new Set();
	liste.forEach((d, i) => {
		if (vus.has(d.id)) ctx.addIssue({ code: 'custom', message: `identifiant de diapo en double : ${d.id}`, path: [i, 'id'] });
		vus.add(d.id);
	});
});
