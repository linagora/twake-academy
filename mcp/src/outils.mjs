// Outils MCP (lecture seule) : rechercher, lire_page, lister_videos. Réponses en Markdown, chaque
// passage avec son lien, pour qu'un modèle quelconque puisse répondre en citant ses sources.

import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { LIMITES } from './config.mjs';
import { ErreurOutil } from './moteur.mjs';

const VERSION = '0.1.0';
const LECTURE_SEULE = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const CONTENU =
	'Twake Academy est la base de connaissance publique de Twake.ai, la suite collaborative souveraine et open source éditée par LINAGORA : ' +
	'un module par application (Mail, Agenda, Contacts, Drive, Chat, Visio, Space, OnlyOffice, Docs, Notes, Grist, BigBlueButton, Twake AI, MCP, Bridge Microsoft Teams, applications mobiles…) ' +
	'avec ses pas-à-pas, une FAQ, et des pages sur la sécurité, l’administration, l’architecture, le déploiement et la migration, en français et en anglais.';

export const INSTRUCTIONS =
	`${CONTENU} Cherchez avec rechercher, lisez une page entière avec lire_page, trouvez les démos avec lister_videos. ` +
	'Répondez à partir des passages renvoyés, sans rien ajouter qu’ils ne disent, et citez les liens des pages. ' +
	'(EN: Twake Academy is the public knowledge base of Twake.ai, LINAGORA’s sovereign open-source collaborative suite, in French and English. ' +
	'Search with rechercher, read a page with lire_page, list demo videos with lister_videos; answer from the returned passages and cite the page links.)';

const CITER = 'Citez les liens des pages dans votre réponse.';

/** Aide au choix du module : clé du site → produit, quand elles diffèrent. */
const NOMS_MODULES = { agenda: 'Twake Calendar', bureautique: 'OnlyOffice', ia: 'Twake AI', 'applications-mobiles': 'applications mobiles', signature: 'signature électronique', softphone: 'téléphonie' };

const rendu = (texte) => ({ content: [{ type: 'text', text: texte }] });
const erreur = (texte) => ({ content: [{ type: 'text', text: texte }], isError: true });

/** Exécute un outil ; une ErreurOutil devient une réponse d'erreur lisible par le modèle. */
const proteger = (fonction) => async (arguments_) => {
	try {
		return await fonction(arguments_);
	} catch (cause) {
		if (cause instanceof ErreurOutil) return erreur(cause.message);
		throw cause;
	}
};

const lien = (texte, url) => `[${texte.replace(/([[\]])/g, '\\$1')}](${url})`;

export function formaterRecherche(question, { langue, passages }) {
	const portee = langue ? (langue === 'fr' ? 'pages en français' : 'pages en anglais') : 'pages en français et en anglais';
	if (passages.length === 0) {
		return `Twake Academy : aucun passage trouvé pour « ${question} » (${portee}). Reformulez, retirez le filtre de module ou changez de langue.`;
	}
	const blocs = passages.map((p, i) => {
		const titre = p.section ? `${p.titre} › ${p.section}` : p.titre;
		const details = [p.module && `module ${p.module}`, p.langue, `score ${p.score}`].filter(Boolean).join(' · ');
		return `### ${i + 1}. ${lien(titre, p.url)}\n${details}\n\n${p.extrait}`;
	});
	return `Twake Academy : ${passages.length} passage(s) pour « ${question} » (${portee}). ${CITER}\n\n${blocs.join('\n\n')}`;
}

export function formaterPage(page) {
	const entete = [`# ${page.titre}`, `URL : ${page.url}`, [`Langue : ${page.langue}`, page.module && `Module : ${page.module}`, page.traduction && `Traduction : ${page.traduction}`].filter(Boolean).join(' · ')];
	const sommaire = page.sections.filter((s) => s.niveau > 1).map((s) => `${'  '.repeat(s.niveau - 2)}- ${lien(s.titre, s.url)}`);
	const videos = page.videos.map((v) => `- ${lien(v.titre, v.lien)}`);
	if (page.playlist) videos.push(`- Playlist : ${page.playlist}`);
	const corps = page.sections.map((s) => (s.niveau === 1 ? s.texte : `${'#'.repeat(s.niveau)} ${s.titre}\n\n${s.texte}`.trim())).filter(Boolean);
	return [
		entete.join('\n'),
		sommaire.length ? `Sections :\n${sommaire.join('\n')}` : '',
		videos.length ? `Vidéos :\n${videos.join('\n')}` : '',
		CITER,
		'---',
		corps.join('\n\n'),
	]
		.filter(Boolean)
		.join('\n\n');
}

export function formaterVideos(videos, { module, langue }) {
	const filtres = [module && `module ${module}`, langue].filter(Boolean).join(', ');
	if (videos.length === 0) return `Twake Academy : aucune vidéo publiée${filtres ? ` (${filtres})` : ''}.`;
	const lignes = videos.map((v) => `- ${lien(v.titre, v.lien)} — page : ${lien(v.titrePage, v.page)}${v.module ? ` · module ${v.module}` : ''} · ${v.langue}`);
	return `Twake Academy : ${videos.length} démo(s) vidéo sur YouTube${filtres ? ` (${filtres})` : ''}. ${CITER}\n\n${lignes.join('\n')}`;
}

/** Serveur MCP (un par requête, sans état) branché sur le moteur. */
export function creerServeurMcp(moteur) {
	const serveur = new McpServer({ name: 'twake-academy', title: 'Twake Academy', version: VERSION }, { instructions: INSTRUCTIONS });
	const modules = (moteur.modules.length > 0 ? z.enum(moteur.modules) : z.string().max(64))
		.optional()
		.describe(
			`Limiter à un module (clé du site) : ${moteur.modules.map((m) => (NOMS_MODULES[m] ? `${m} (${NOMS_MODULES[m]})` : m)).join(', ')}. Sans module : tout le site (FAQ, sécurité, administration… compris).`
		);
	const langue = z.enum(['fr', 'en']).optional();

	serveur.registerTool(
		'rechercher',
		{
			title: 'Rechercher dans Twake Academy',
			description:
				`${CONTENU} Recherche hybride (mots exacts et sens) : passez la question de l’utilisateur en langage naturel, telle quelle ou reformulée. ` +
				'Renvoie les passages les plus pertinents : titre de la page, section, extrait, lien direct vers la section et score. ' +
				`${CITER} Pour le détail d’une page, appelez lire_page. ` +
				'(EN: Hybrid keyword + semantic search of the Twake.ai knowledge base, French and English; returns passages with links to cite.)',
			inputSchema: z.object({
				question: z.string().min(1).max(LIMITES.question).describe(`Question ou mots-clés en langage naturel, en français ou en anglais (${LIMITES.question} caractères au plus).`),
				langue: langue.describe('Langue des pages : fr ou en. Par défaut, la langue de la question si elle se devine, sinon les deux.'),
				module: modules,
				limite: z
					.number()
					.int()
					.min(1)
					.max(LIMITES.resultatsMax)
					.optional()
					.describe(`Nombre de passages (1 à ${LIMITES.resultatsMax}, ${LIMITES.resultatsParDefaut} par défaut).`),
			}),
			annotations: LECTURE_SEULE,
		},
		proteger(async ({ question, langue: l, module, limite }) => rendu(formaterRecherche(question.trim(), await moteur.rechercher({ question, langue: l, module, limite }))))
	);

	serveur.registerTool(
		'lire_page',
		{
			title: 'Lire une page de Twake Academy',
			description:
				'Lit une page entière de Twake Academy (base de connaissance publique de Twake.ai) : texte complet, sections avec leurs liens, démos vidéo. ' +
				'Prend l’URL d’une page du site public, par exemple un lien renvoyé par rechercher (l’ancre est permise). Toute URL hors du site public est refusée. ' +
				'(EN: Reads a full Twake Academy page from its public URL.)',
			inputSchema: z.object({
				url: z.string().min(1).max(500).describe('URL de la page sur https://twake-academy.twake.app (ou son chemin, par exemple /fr/faq/).'),
			}),
			annotations: LECTURE_SEULE,
		},
		proteger(async ({ url }) => rendu(formaterPage(moteur.page(url))))
	);

	serveur.registerTool(
		'lister_videos',
		{
			title: 'Lister les démos vidéo',
			description:
				'Liste les démos vidéo de Twake Academy publiées sur YouTube (prise en main de chaque module de Twake.ai, gestes courants) : titre, lien YouTube et page du site qui la présente. ' +
				'Filtres facultatifs : module et langue. (EN: Lists Twake.ai demo videos with their YouTube link and site page.)',
			inputSchema: z.object({ module: modules, langue: langue.describe('Langue des vidéos : fr ou en. Par défaut, les deux.') }),
			annotations: LECTURE_SEULE,
		},
		proteger(async ({ module, langue: l }) => rendu(formaterVideos(moteur.videos({ module, langue: l }), { module, langue: l })))
	);

	return serveur;
}
