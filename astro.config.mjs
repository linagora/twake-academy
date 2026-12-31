// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clientIdOf, currentBuild } from './src/config/audiences.mjs';
import { isLocalExample, listClientIds, loadClient } from './src/config/clients.mjs';
import { DEFAULT_LOCALE, LOCALES } from './src/config/locales.mjs';
import { satteri } from '@astrojs/markdown-satteri';
import { audienceBlocksPlugin } from './src/plugins/audience-blocks.mjs';
import { faqIntegration, faqPlugin } from './src/plugins/faq.mjs';
import { figureCaptionsPlugin } from './src/plugins/figure-captions.mjs';
import { internalLinksPlugin } from './src/plugins/internal-links.mjs';
import { publishedIds } from './scripts/lib/content.mjs';
import { videoPlaceholderWarnings } from './src/plugins/video-placeholders.mjs';
import { clientFile } from './src/lib/custom-home/client-file.mjs';
import { isolateClientCss } from './src/lib/custom-home/css.mjs';
import { parseClientHtml } from './src/lib/custom-home/html.mjs';

const build = currentBuild();

// Espace client (KB_CLIENT) : seule la configuration de ce client est lue.
const clientId = clientIdOf(build);
const client = clientId ? loadClient(clientId) : undefined;
const customHome = client?.homepage ? Object.fromEntries(Object.entries(client.homepage).map(([key, name]) => {
	const source = readFileSync(clientFile(join('clients', client.id), name, key === 'css' ? ['.css'] : ['.html']), 'utf8');
	return [key, key === 'css' ? isolateClientCss(source) : source];
})) : null;
const homeImages = new Set();
for (const [key, html] of Object.entries(customHome ?? {})) {
	if (key === 'css') continue;
	const visit = (/** @type {any} */ node) => {
		if (node.tagName === 'img') homeImages.add(node.attrs.find((/** @type {{name: string}} */ attr) => attr.name === 'src').value);
		for (const child of node.childNodes ?? []) visit(child);
	};
	visit(parseClientHtml(html));
}
const homeAssetsPlugin = {
	name: 'client-home-assets',
	resolveId(/** @type {string} */ id) { return id === 'virtual:client-home-assets' ? '\0client-home-assets' : undefined; },
	load(/** @type {string} */ id) {
		if (id !== '\0client-home-assets') return;
		const assets = [...homeImages];
		if (assets.length && !client) throw new Error('Ressource client sans espace client.');
		const imports = assets.map((name, i) => `import image${i} from ${JSON.stringify(`${clientFile(join('clients', client?.id ?? ''), name, ['.png', '.jpg', '.jpeg', '.webp', '.gif'])}?url`)};`).join('\n');
		return `${imports}\nexport default {${assets.map((name, i) => `${JSON.stringify(name)}: image${i}`).join(',')}};`;
	},
};
const CLIENTS_SITE_URL = process.env.CLIENTS_SITE_URL || 'https://academy-clients.twake.example';
// Espace client : préfixe des liens et pages publiées (liens Markdown, liens ajoutés par le gabarit FAQ).
const clientLinks = client ? { base: `/${client.id}`, published: publishedIds(build, client) } : {};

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
					`${client ? `/${client.id}` : ''}/${langue}/pourquoi-twake/${page}/`,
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
					`${client ? `/${client.id}` : ''}/${langue}/deployer/${nouvelle}/`,
				])
			)
		),
		// Pages de la passerelle Microsoft Teams, regroupées dans leur rubrique (2026-12-28).
		...Object.fromEntries(
			(client && !client.modules.includes('bridge-microsoft-teams') ? [] : ['fr', 'en']).flatMap((langue) =>
				[
					['administration/microsoft-teams', 'administrer'],
					['modules/chat/discuter-avec-teams', 'discuter-avec-teams'],
					['modules/chat/groupe-avec-teams', 'groupe-avec-teams'],
				].map(([ancienne, nouvelle]) => [
					`/${langue}/${ancienne}/`,
					`${client ? `/${client.id}` : ''}/${langue}/modules/bridge-microsoft-teams/${nouvelle}/`,
				])
			)
		),
	},
	markdown: {
		// Retire les blocs <Interne> du build public avant toute compilation.
		processor: satteri({
			mdastPlugins: [
				audienceBlocksPlugin(build, listClientIds()),
				// Espace client : liens Markdown préfixés, ou rendus en texte s'ils visent une page absente.
				// La liste des pages est lue au démarrage : en dev, relancer après l'ajout d'une page.
				internalLinksPlugin(clientLinks),
				// Image seule avec un titre : figure légendée.
				figureCaptionsPlugin(),
				// Page `gabarit: faq` : questions en accordéons, filtre, pastilles des thèmes (src/plugins/faq.mjs).
				faqPlugin(clientLinks),
			],
		}),
	},
	vite: {
		plugins: [homeAssetsPlugin],
		// Constantes de build dédiées : Astro remplace import.meta.env.* par les variables
		// d'environnement, même vides, ce qui écraserait les valeurs par défaut.
		define: {
			__KB_CUSTOM_HOME__: JSON.stringify(customHome),
			__KB_BUILD__: JSON.stringify(build),
			__KB_SITE_URLS__: JSON.stringify({ public: PUBLIC_SITE_URL, interne: INTERNAL_SITE_URL }),
			__KB_STAFF_EMAIL_DOMAIN__: JSON.stringify(process.env.STAFF_EMAIL_DOMAIN || 'linagora.com'),
			// Client de l'espace courant (sans son groupe), `null` hors espace client.
			__KB_CLIENT__: JSON.stringify(
				client
					? { id: client.id, nom: client.nom, modules: client.modules, instance: client.instance, accueil: client.accueil ?? null, brandLogo: client.brandLogo, cartes_modules: client.cartes_modules }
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
			name: 'exclusion-recette-locale',
			hooks: {
				'astro:config:setup': ({ command }) => {
					if (client && command === 'build' && isLocalExample(client.id)) {
						throw new Error('Cet espace de recette locale ne peut pas être compilé pour la production.');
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
