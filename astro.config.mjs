// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { currentBuild } from './src/config/audiences.mjs';
import { satteri } from '@astrojs/markdown-satteri';
import { audienceBlocksPlugin } from './src/plugins/audience-blocks.mjs';

const build = currentBuild();

// URLs des deux sites, à fournir au build (voir docs/DECISIONS.md).
const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || 'https://academy.twake.example';
const INTERNAL_SITE_URL = process.env.INTERNAL_SITE_URL || 'https://academy-interne.twake.example';
// Base du lien « Modifier le Markdown », ex. https://gitlab.example/linagora/twake-academy/-/edit/main/
const EDIT_LINK_BASE_URL = process.env.EDIT_LINK_BASE_URL;

/** Pages techniques (tests de fuite) : jamais dans la navigation ni le sitemap. */
const isTestPage = (/** @type {string} */ url) => /\/_tests\//.test(url);

export default defineConfig({
	site: build === 'public' ? PUBLIC_SITE_URL : INTERNAL_SITE_URL,
	outDir: `./dist/${build}`,
	// Cache de contenu séparé par build : aucune entrée interne ne peut resservir au build public.
	cacheDir: `./node_modules/.astro-${build}`,
	redirects: { '/': '/fr/' },
	markdown: {
		// Retire les blocs <Interne> du build public avant toute compilation.
		processor: satteri({ mdastPlugins: [audienceBlocksPlugin(build)] }),
	},
	vite: {
		define: {
			'import.meta.env.KB_AUDIENCE': JSON.stringify(build),
			'import.meta.env.PUBLIC_SITE_URL': JSON.stringify(PUBLIC_SITE_URL),
			'import.meta.env.INTERNAL_SITE_URL': JSON.stringify(INTERNAL_SITE_URL),
		},
	},
	integrations: [
		starlight({
			title: 'Twake Academy',
			// 404 personnalisée dans src/pages/404.astro (une entrée de contenu « 404 » entre en conflit de route).
			disable404Route: true,
			favicon: '/favicon.png',
			defaultLocale: 'fr',
			locales: {
				fr: { label: 'Français', lang: 'fr' },
				en: { label: 'English', lang: 'en' },
			},
			customCss: [
				'@fontsource/inter/latin-400.css',
				'@fontsource/inter/latin-500.css',
				'@fontsource/inter/latin-600.css',
				'@fontsource/inter-tight/latin-600.css',
				'./src/styles/tokens.css',
			],
			...(EDIT_LINK_BASE_URL ? { editLink: { baseUrl: EDIT_LINK_BASE_URL } } : {}),
			lastUpdated: true,
			sidebar: [
				{
					label: 'Modules',
					translations: { en: 'Modules' },
					items: [{ autogenerate: { directory: 'modules' } }],
				},
			],
		}),
		// Déclaré ici (Starlight n'ajoute alors pas le sien) pour exclure les pages de test.
		sitemap({
			i18n: { defaultLocale: 'fr', locales: { fr: 'fr', en: 'en' } },
			filter: (page) => !isTestPage(page),
		}),
	],
});
