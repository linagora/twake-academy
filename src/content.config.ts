import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';
import { AUDIENCES, DEFAULT_PAGE_AUDIENCE, DEFAULT_VIDEO_AUDIENCE } from './config/audiences.mjs';
import { audienceDocsLoader } from './plugins/audience-loader.mjs';
import frStrings from './content/i18n/fr.json';
import { diaposSchema } from './lib/presentation/schema.mjs';

const audience = z.enum(AUDIENCES);

/** Texte par langue ; `fr` sert de repli. */
const localized = z.object({ fr: z.string(), en: z.string().optional() }).catchall(z.string());

/** `miniature` : image locale (à côté de la page) servie par le site, jamais une image de YouTube. */
const video = (image: () => z.ZodTypeAny) => z.object({
	youtube: z.string(),
	miniature: image().optional(),
	peertube: z.string().optional(), // réservé pour une migration future, non utilisé
	titre: localized,
	description: localized.optional(),
	audience: audience.default(DEFAULT_VIDEO_AUDIENCE),
});

export const collections = {
	docs: defineCollection({
		loader: audienceDocsLoader(),
		schema: docsSchema({
			extend: ({ image }) => z.object({
				audience: audience.default(DEFAULT_PAGE_AUDIENCE),
				// Page qui dessine elle-même toute sa largeur (accueil, vidéothèque) : ni titre ni marges.
				fullWidth: z.boolean().default(false),
				module: z.string().optional(),
				// Page hors module (modules/applications-mobiles/) : rangée dans le menu juste après ce module.
				apres: z.string().optional(),
				tagline: z.string().optional(),
				tags: z.array(z.string()).optional(),
				playlist: z.string().optional(),
				videos: z.array(video(image)).optional(),
				// Diapos de la présentation générée (docs/superpowers/specs/2026-11-21-presentation-generee-design.md).
				diapos: diaposSchema.optional(),
				// `faq` : « ## Thème », « ### Question », réponse → questions en accordéons, filtre et pastilles
				// des thèmes (src/plugins/faq.mjs, src/components/Faq.astro).
				// `legal` : pages légales d'une application publiée dans un magasin. Ni menu, ni rubriques, ni pied du site
				// (src/components/LegalHeader.astro).
				gabarit: z.enum(['faq', 'legal']).optional(),
			}),
		}),
	}),
	i18n: defineCollection({
		loader: i18nLoader(),
		// Chaînes propres au site (clés kb.*), déclarées depuis le fichier français.
		schema: i18nSchema({
			extend: z.object(Object.fromEntries(Object.keys(frStrings).map((key) => [key, z.string().optional()]))),
		}),
	}),
};
