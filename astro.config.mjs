// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { fileURLToPath } from 'node:url';
import { clientIdOf, currentBuild, isVisible } from './src/config/audiences.mjs';
import { excludedFromClient, listClientIds, loadClient } from './src/config/clients.mjs';
import { splitId } from './src/lib/module-pages.mjs';
import { DEFAULT_LOCALE, LOCALES } from './src/config/locales.mjs';
import { satteri } from '@astrojs/markdown-satteri';
import { audienceBlocksPlugin } from './src/plugins/audience-blocks.mjs';
import { faqIntegration, faqPlugin } from './src/plugins/faq.mjs';
import { figureCaptionsPlugin } from './src/plugins/figure-captions.mjs';
import { internalLinksPlugin } from './src/plugins/internal-links.mjs';
import { listPages, publishedIds } from './scripts/lib/content.mjs';
import { videoPlaceholderWarnings } from './src/plugins/video-placeholders.mjs';

const build = currentBuild();

// Espace client (KB_CLIENT) : seule la configuration de ce client est lue.
const clientId = clientIdOf(build);
const client = clientId ? loadClient(clientId) : undefined;
const CLIENTS_SITE_URL = process.env.CLIENTS_SITE_URL || 'https://academy-clients.twake.example';
// Espace client : préfixe des liens et pages publiées (liens Markdown, liens ajoutés par le gabarit FAQ).
const clientLinks = client ? { base: `/${client.id}`, published: publishedIds(build, client) } : {};
const excludedRedirects = client ? Object.fromEntries(listPages().filter((/** @type {any} */ page) => isVisible(page.audience, build) && excludedFromClient(page, client)).map((/** @type {any} */ page) => {
	const { locale, path } = splitId(page.id);
	return [`/${locale}/${path}/`, `/${client.id}/${locale}/`];
})) : {};
/** Une ancienne adresse ne doit pas rediriger vers une rubrique masquée pour ce client. */
const legacyTarget = (/** @type {string} */ langue, /** @type {string} */ path) =>
	client && excludedFromClient({ id: `${langue}/${path}`, data: {} }, client)
		? `/${client.id}/${langue}/`
		: `${client ? `/${client.id}` : ''}/${langue}/${path}/`;

// URLs des deux sites, à fournir au build (voir docs/DECISIONS.md).
const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || 'https://academy.twake.example';
const INTERNAL_SITE_URL = process.env.INTERNAL_SITE_URL || 'https://academy-interne.twake.example';
// Base du lien « Modifier le Markdown », ex. https://gitlab.example/linagora/twake-academy/-/edit/main/
const EDIT_LINK_BASE_URL = process.env.EDIT_LINK_BASE_URL;

/** Pages techniques (tests de fuite) : jamais dans la navigation ni le sitemap. */
const isTestPage = (/** @type {string} */ url) => /\/_tests\//.test(url);

export default defineConfig({
	site: client ? CLIENTS_SITE_URL : build === 'public' ? PUBLIC_SITE_URL : INTERNAL_SITE_URL,
	// Espace client servi sous /<id>/ (deploy/nginx/clients.conf).
	...(client ? { base: `/${client.id}` } : {}),
	outDir: client ? `./dist/clients/${client.id}` : `./dist/${build}`,
	// Cache de contenu séparé par build : aucune entrée d'un autre build ne peut resservir.
	cacheDir: `./node_modules/.astro-${build.replace(':', '-')}`,
	// Astro n'ajoute pas le préfixe à la cible d'une redirection : elle est donnée entière.
	redirects: {
		'/': client ? `/${client.id}/fr/` : '/fr/',
		// Pages déplacées de « Déployer » vers « Pourquoi Twake.ai » (2026-11-21).
		...Object.fromEntries(
			['fr', 'en'].flatMap((langue) =>
				['couverture-m365', 'feuille-de-route'].map((page) => [
					`/${langue}/deployer/${page}/`,
					legacyTarget(langue, `pourquoi-twake/${page}`),
				])
			)
		),
		// Pages de « Déployer » renommées ou supprimées (2026-11-21).
		...Object.fromEntries(
			['fr', 'en'].flatMap((langue) =>
				[
					['planning-type', 'methodologie-migration'],
					['phasage', 'methodologie-migration'],
					['migration', 'outillage-migration'],
				].map(([ancienne, nouvelle]) => [
					`/${langue}/deployer/${ancienne}/`,
					legacyTarget(langue, `deployer/${nouvelle}`),
				])
			)
		),
		...excludedRedirects,
	},
	markdown: {
		// Retire les blocs <Interne> du build public avant toute compilation.
		processor: satteri({
			mdastPlugins: [
				audienceBlocksPlugin(build, listClientIds()),
				// Espace client : liens Markdown préfixés, ou rendus en texte s'ils visent une page absente.
				// La liste des pages est lue au démarrage : en dev, relancer après l'ajout d'une page.
				// Page `gabarit: faq` : questions en accordéons, filtre, pastilles des thèmes (src/plugins/faq.mjs).
				faqPlugin({ ...clientLinks, hiddenSections: client?.navigation?.lateral_masquer ?? [], modules: client?.modules }),
				internalLinksPlugin(clientLinks),
				// Image seule avec un titre : figure légendée.
				figureCaptionsPlugin(),
			],
		}),
	},
	vite: {
		// Constantes de build dédiées : Astro remplace import.meta.env.* par les variables
		// d'environnement, même vides, ce qui écraserait les valeurs par défaut.
		define: {
			__KB_BUILD__: JSON.stringify(build),
			__KB_SITE_URLS__: JSON.stringify({ public: PUBLIC_SITE_URL, interne: INTERNAL_SITE_URL }),
			__KB_STAFF_EMAIL_DOMAIN__: JSON.stringify(process.env.STAFF_EMAIL_DOMAIN || 'linagora.com'),
			// Client de l'espace courant (sans son groupe), `null` hors espace client.
			__KB_CLIENT__: JSON.stringify(
				client
					? { id: client.id, nom: client.nom, modules: client.modules, instance: client.instance, accueil: client.accueil ?? null, hero: client.hero ?? null, liens: client.liens ?? {}, navigation: client.navigation ?? null, page_accueil: client.page_accueil ?? null, footer: client.footer ?? null, bouton_flottant: client.bouton_flottant ?? null }
					: null
			),
		},
		resolve: {
			// Logo du client : seul son dossier est atteignable. Hors espace client, src/assets/ (sans logo.*).
			alias: {
				'@client': fileURLToPath(new URL(client ? `./clients/${client.id}/` : './src/assets/', import.meta.url)),
			},
		},
	},
	integrations: [
		{
			name: 'catalogue-templates-local',
			hooks: {
				'astro:config:setup': ({ command, injectRoute, addWatchFile }) => {
					if (command === 'dev') {
						if (clientId) addWatchFile(new URL(`./clients/${clientId}/client.yml`, import.meta.url));
						injectRoute({ pattern: '/templates', entrypoint: './src/dev/templates.astro' });
						injectRoute({ pattern: '/templates/footer', entrypoint: './src/dev/footer.astro' });
						injectRoute({ pattern: '/templates/menu-lateral', entrypoint: './src/dev/sidebar.astro' });
						injectRoute({ pattern: '/templates/bouton-flottant', entrypoint: './src/dev/floating.astro' });
						injectRoute({ pattern: '/templates/navbar', entrypoint: './src/dev/navbar.astro' });
						injectRoute({ pattern: '/templates/mon-espace', entrypoint: './src/dev/my-space.astro' });
						for (const topic of ['configuration-yaml', 'identite', 'couleurs', 'boutons', 'liens', 'images', 'modules']) injectRoute({ pattern: `/templates/${topic}`, entrypoint: './src/dev/guides.astro' });
						injectRoute({ pattern: '/templates/modeles-accueil', entrypoint: './src/dev/home-examples.astro' });
						for (const model of ['cible', 'complet']) {
							injectRoute({ pattern: `/templates/modeles-accueil/${model}`, entrypoint: './src/dev/home-example-detail.astro' });
							injectRoute({ pattern: `/templates/modeles-accueil/${model}/apercu`, entrypoint: './src/dev/home-example-preview.astro' });
							injectRoute({ pattern: `/templates/modeles-accueil/${model}/apercu-en`, entrypoint: './src/dev/home-example-preview.astro' });
						}
						injectRoute({ pattern: '/templates/image', entrypoint: './src/dev/image.astro' });
						injectRoute({ pattern: '/templates/hero', entrypoint: './src/dev/hero.astro' });
						for (const topic of ['cartes', 'deux-colonnes', 'texte-image', 'etapes', 'multimedia', 'bandeaux']) injectRoute({ pattern: `/templates/${topic}`, entrypoint: './src/dev/block-topic.astro' });
					}
				},
			},
		},
		starlight({
			title: 'Twake Academy',
			// 404 personnalisée dans src/pages/404.astro (une entrée de contenu « 404 » entre en conflit de route).
			disable404Route: true,
			favicon: '/favicon.png',
			defaultLocale: DEFAULT_LOCALE,
			locales: LOCALES,
			customCss: [
				'@fontsource/inter/latin-400.css',
				'@fontsource/inter/latin-500.css',
				'@fontsource/inter/latin-600.css',
				'@fontsource/inter-tight/latin-600.css',
				'@fontsource/inter-tight/latin-700.css',
				'./src/styles/tokens.css',
				'./src/styles/theme.css',
			],
			components: {
				Header: './src/overrides/Header.astro',
				PageFrame: './src/overrides/PageFrame.astro',
				TwoColumnContent: './src/overrides/TwoColumnContent.astro',
				ContentPanel: './src/overrides/ContentPanel.astro',
				Sidebar: './src/overrides/Sidebar.astro',
				PageSidebar: './src/overrides/PageSidebar.astro',
				PageTitle: './src/overrides/PageTitle.astro',
				Footer: './src/overrides/Footer.astro',
				ThemeProvider: './src/overrides/ThemeProvider.astro',
			},
			expressiveCode: {
				themes: ['github-dark-default'],
				styleOverrides: {
					borderRadius: '16px',
					codeBackground: '#0A204A',
					frames: { editorBackground: '#0A204A', terminalBackground: '#0A204A' },
				},
			},
			...(EDIT_LINK_BASE_URL ? { editLink: { baseUrl: EDIT_LINK_BASE_URL } } : {}),
			lastUpdated: true,
			routeMiddleware: './src/route-data.ts',
			// Groupes vides (ex. sections internes dans le build public) masqués par src/overrides/Sidebar.astro.
			sidebar: [
				{
					label: 'Pourquoi Twake.ai',
					translations: { en: 'Why Twake.ai' },
					items: [{ autogenerate: { directory: 'pourquoi-twake' } }],
				},
				{ label: 'Modules', translations: { en: 'Modules' }, items: [{ autogenerate: { directory: 'modules' } }] },
				{ label: 'Guides', translations: { en: 'Guides' }, items: [{ autogenerate: { directory: 'guides' } }] },
				{
					label: 'Administration',
					translations: { en: 'Administration' },
					items: [{ autogenerate: { directory: 'administration' } }],
				},
				{
					label: 'Technologies',
					translations: { en: 'Technologies' },
					items: [{ autogenerate: { directory: 'technologie' } }],
				},
				{
					label: 'Sécurité',
					translations: { en: 'Security' },
					items: [{ autogenerate: { directory: 'securite' } }],
				},
				{
					label: 'Écosystème',
					translations: { en: 'Ecosystem' },
					items: [{ autogenerate: { directory: 'ecosysteme' } }],
				},
				{
					label: 'Déployer Twake.ai',
					translations: { en: 'Deploy Twake.ai' },
					items: [{ autogenerate: { directory: 'deployer' } }],
				},
				{
					label: 'Questions fréquentes',
					translations: { en: 'Frequently asked questions' },
					items: [{ autogenerate: { directory: 'faq' } }],
				},
				{
					label: 'Interne',
					translations: { en: 'Internal' },
					items: [
						{ autogenerate: { directory: 'avant-vente' } },
						{ autogenerate: { directory: 'projets' } },
						{ autogenerate: { directory: 'contribuer' } },
					],
				},
			],
		}),
		// Déclaré ici (Starlight n'ajoute alors pas le sien) pour exclure les pages de test.
		sitemap({
			i18n: {
				defaultLocale: DEFAULT_LOCALE,
				locales: Object.fromEntries(Object.entries(LOCALES).map(([code, { lang }]) => [code, lang])),
			},
			filter: (page) => !isTestPage(page),
		}),
		// Après starlight() : retire les liens d'ancre de Starlight des titres de question (<summary>).
		faqIntegration(),
		videoPlaceholderWarnings(build),
	],
});
