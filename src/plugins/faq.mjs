import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import GithubSlugger from 'github-slugger';
import { DEFAULT_LOCALE, LOCALES } from '../config/locales.mjs';
import { isPublished, localTarget } from './internal-links.mjs';
import { isHiddenSidebarPath } from '../config/sidebar-sections.mjs';

/**
 * Gabarit « questions fréquentes » (frontmatter `gabarit: faq`).
 *
 * Le rédacteur écrit une page ordinaire : `## Thème`, `### Question`, puis la réponse.
 * Le plugin Sätteri (mdast) `faqPlugin` en fait, au build :
 * - en tête, un champ de filtre (révélé par src/scripts/faq.ts) et une pastille par thème ;
 * - chaque question dans un `<details>` fermé, son titre `###` (et son ancre) dans le `<summary>` ;
 * - sous la réponse, le renvoi « Voir [page](lien) » devenu « Lire le guide », et un bouton
 *   « Copier le lien » (révélé par le script) ;
 * - en bas de page, le bloc « Vous n'avez pas trouvé ? ».
 *
 * Renvoi vers le guide : le dernier paragraphe de la réponse (hors blocs <Interne>), seul, qui
 * commence par « Voir » (ou « See ») et ne contient que des liens séparés par « , », « et » ou « and ».
 * Un paragraphe d'une autre forme reste un paragraphe ordinaire de la réponse.
 *
 * Le plugin tourne après audience-blocks : un bloc <Interne> retiré du build n'est jamais vu.
 * Une question entièrement interne (`### …` dans un bloc <Interne>) devient un accordéon dans ce bloc.
 *
 * Ancres : celles que Starlight donnerait (github-slugger, dans l'ordre du document). Le plugin les
 * pose lui-même sur les titres pour que les pastilles visent les bons thèmes.
 */
export const GABARIT_FAQ = 'faq';

const STRINGS = Object.fromEntries(
	Object.keys(LOCALES).map((code) => [
		code,
		JSON.parse(readFileSync(new URL(`../content/i18n/${code}.json`, import.meta.url), 'utf8')),
	])
);

/**
 * @param {{ base?: string, published?: Set<string>, hiddenSections?: string[], modules?: string[] }} options Espace client : préfixe des liens
 *   ajoutés par le gabarit, et pages publiées (un lien vers une page absente n'est pas ajouté).
 */
export function faqPlugin({ base = '', published, hiddenSections = [], modules } = {}) {
	return ({ data, fileURL }) => {
		if (data?.astro?.frontmatter?.gabarit !== GABARIT_FAQ) return undefined;
		const locale = localeOf(fileURL);
		return {
			name: 'twake-faq',
			before(root, ctx) {
				const nodes = base ? filtrerFaqClient(root.children, { published, hiddenSections, modules, rename: (node, value) => ctx.setField(node, 'value', value) }) : root.children;
				const enfants = structurerFaq(nodes, {
					t: translator(locale),
					lien: (path) => internalLink(`/${locale}/${path}/`, { base, published }),
					poserAncre: (titre, id) => ctx.setField(titre, 'data', avecId(titre, id)),
					labelTheme: (label) => base && modules && !modules.includes('contacts') ? ({ 'Agenda et contacts': 'Agenda', 'Calendar and contacts': 'Calendar' }[label] ?? label) : label,
				});
				if (enfants || base) ctx.setField(root, 'children', enfants ?? nodes);
			},
		};
	};
}

/** Retire les questions dont les guides pointent vers des contenus exclus du client. */
export function filtrerFaqClient(nodes, { published, hiddenSections = [], modules, rename = (node, value) => { node.value = value; } } = {}) {
	const containsExcludedLink = (node) => {
		if (node.type === 'link') {
			const target = localTarget(node.url);
			if (target && (isHiddenSidebarPath(target.path, hiddenSections) || (published && !isPublished(target, published)))) return true;
		}
		return (node.children ?? []).some(containsExcludedLink);
	};
	const result = [];
	let theme;
	let themeBody = [];
	let question = [];
	const flushQuestion = () => { if (question.length && !question.some(containsExcludedLink)) themeBody.push(...question); question = []; };
	const flushTheme = () => {
		flushQuestion();
		if (theme && themeBody.some((node) => node.type === 'heading' && node.depth === 3)) result.push(theme, ...themeBody);
		theme = undefined; themeBody = [];
	};
	for (const node of nodes) {
		if (node.type === 'heading' && node.depth === 2) {
			flushTheme();
			theme = node;
			if (modules && !modules.includes('contacts') && node.children?.length === 1 && node.children[0].type === 'text') {
				const replacements = { 'Agenda et contacts': 'Agenda', 'Calendar and contacts': 'Calendar' };
				const replacement = replacements[node.children[0].value];
				if (replacement) rename(node.children[0], replacement);
			}
		} else if (node.type === 'heading' && node.depth === 3) {
			flushQuestion(); question = [node];
		} else if (question.length) question.push(node);
		else if (theme) themeBody.push(node);
		else result.push(node);
	}
	flushTheme();
	return result;
}

/**
 * Plugin hast, à exécuter après les liens d'ancre de Starlight (voir faqIntegration) :
 * Starlight entoure chaque titre d'un `<div class="sl-heading-wrapper">` avec un lien d'ancre,
 * interdits dans un `<summary>`. Le titre de la question y reste seul ; le bouton
 * « Copier le lien » remplace le lien d'ancre.
 */
export function faqSummaryHeadingsPlugin() {
	return ({ data }) => {
		if (data?.astro?.frontmatter?.gabarit !== GABARIT_FAQ) return undefined;
		return {
			name: 'twake-faq-summary-headings',
			element: {
				filter: ['div'],
				visit(node, ctx) {
					if (!classesOf(node).includes('sl-heading-wrapper')) return;
					const parent = ctx.parent(node);
					if (parent?.type !== 'element' || parent.tagName !== 'summary') return;
					const titre = node.children.find((child) => child.type === 'element' && /^h[1-6]$/.test(child.tagName));
					if (titre) ctx.replaceNode(node, titre);
				},
			},
		};
	};
}

/**
 * Intégration Astro : ajoute faqSummaryHeadingsPlugin en fin de chaîne hast, après les plugins
 * que Starlight y enregistre. À déclarer après starlight() dans `integrations`.
 */
export function faqIntegration() {
	return {
		name: 'twake-faq',
		hooks: {
			'astro:config:setup': ({ config }) => {
				const hastPlugins = config.markdown?.processor?.options?.hastPlugins;
				if (!Array.isArray(hastPlugins)) {
					throw new Error('Gabarit FAQ : le processeur Markdown doit être satteri() (@astrojs/markdown-satteri).');
				}
				hastPlugins.push(faqSummaryHeadingsPlugin());
			},
		},
	};
}

// ---------- Transformation (testée dans faq.test.mjs) ----------

/**
 * Nouveaux enfants de la racine mdast, ou `undefined` si la page n'a aucune question.
 * @param {any[]} nodes
 * @param {{ t: (key: string) => string, lien: (path: string) => string | undefined, poserAncre: (titre: any, id: string) => void }} options
 */
export function structurerFaq(nodes, { t, lien, poserAncre, labelTheme = (label) => label }) {
	if (!contientQuestion(nodes)) return undefined;
	const slugger = new GithubSlugger();
	// Chaque titre reçoit son ancre au passage, dans l'ordre du document.
	const ancre = (titre) => {
		const existant = titre.data?.hProperties?.id;
		if (typeof existant === 'string') return existant;
		const id = slugger.slug(texte(titre));
		poserAncre(titre, id);
		return id;
	};
	const corps = grouper(nodes, { t, ancre });
	const esm = corps.filter((node) => node.type === 'mdxjsEsm');
	const reste = corps.filter((node) => node.type !== 'mdxjsEsm');
	// La barre d'outils se place avant le premier thème ou la première question.
	const debut = reste.findIndex((node) => contientFaq([node]));
	return [...esm, ...reste.slice(0, debut), outils(t, themesDe(reste).map((theme) => ({ ...theme, titre: labelTheme(theme.titre) }))), ...reste.slice(debut), aide(t, lien)];
}

/** Regroupe des nœuds frères : thèmes (`##`), questions (`###`) et leurs réponses. */
function grouper(nodes, { t, ancre }) {
	const sortie = [];
	let theme;
	let question;
	const ajouter = (node) => (theme ? theme.children : sortie).push(node);
	const fermerQuestion = () => {
		if (question) ajouter(finirQuestion(question, t));
		question = undefined;
	};
	const fermerTheme = () => {
		fermerQuestion();
		if (theme) sortie.push(theme);
		theme = undefined;
	};
	for (const node of nodes) {
		if (node.type === 'mdxjsEsm') {
			sortie.push(node);
		} else if (node.type === 'heading' && node.depth === 2) {
			fermerTheme();
			const id = ancre(node);
			theme = element('div', { className: ['kb-faq-theme'], 'data-faq-theme': id }, [node], 'theme');
		} else if (node.type === 'heading' && node.depth === 3) {
			fermerQuestion();
			ancre(node);
			question = { titre: node, reponse: [] };
		} else if (estBloc(node) && contientQuestion(node.children)) {
			// Bloc <Interne> (ou <Client>) qui contient des questions : elles y deviennent des accordéons.
			const bloc = { type: node.type, name: node.name, attributes: node.attributes, children: grouper(node.children, { t, ancre }) };
			if (node.children.some((child) => child.type === 'heading' && child.depth === 2)) {
				fermerTheme();
				sortie.push(bloc);
			} else {
				fermerQuestion();
				ajouter(bloc);
			}
		} else {
			titresDe(node).forEach(ancre);
			if (question) question.reponse.push(node);
			else ajouter(node);
		}
	}
	fermerTheme();
	return sortie;
}

/** `<details>` d'une question : titre dans le `<summary>`, réponse, puis pied (guide, lien). */
function finirQuestion({ titre, reponse }, t) {
	const index = indexGuide(reponse);
	const liens = index === -1 ? [] : liensGuide(reponse[index]);
	const corps = reponse.filter((_, i) => i !== index);
	const pied = [];
	if (liens.length > 0) {
		pied.push(
			element('p', { className: ['kb-faq-guide'] }, [
				element('span', { className: ['kb-faq-guide__label'], 'data-pagefind-ignore': '' }, [
					text(t(liens.length > 1 ? 'kb.faq.guide_other' : 'kb.faq.guide_one')),
				]),
				...liens.flatMap((lien) => [text(' '), lien]),
			])
		);
	}
	pied.push(
		element(
			'button',
			{
				type: 'button',
				className: ['kb-faq-copier'],
				hidden: true,
				'data-faq-copier': '',
				'data-copie': t('kb.faq.copie'),
				'data-echec': t('kb.faq.copieImpossible'),
				'data-pagefind-ignore': '',
			},
			[element('span', { 'data-faq-copier-texte': '' }, [text(t('kb.faq.copier'))])]
		)
	);
	return element(
		'details',
		{ className: ['kb-faq-question'], 'data-faq-question': '' },
		[
			element('summary', { className: ['kb-faq-question__titre'] }, [titre]),
			element('div', { className: ['kb-faq-reponse'] }, [...corps, element('div', { className: ['kb-faq-pied'] }, pied)]),
		],
		'question'
	);
}

/** Index du paragraphe « Voir … » : le dernier nœud de la réponse, hors blocs <Interne> et commentaires ; -1 sinon. */
export function indexGuide(reponse) {
	for (let i = reponse.length - 1; i >= 0; i--) {
		const node = reponse[i];
		if (estBloc(node) || node.type === 'mdxFlowExpression') continue;
		return liensGuide(node).length > 0 ? i : -1;
	}
	return -1;
}

/** Liens d'un paragraphe « Voir [A](…) et [B](…). », ou [] s'il n'a pas exactement cette forme. */
export function liensGuide(node) {
	if (node?.type !== 'paragraph') return [];
	const [premier, ...suite] = node.children;
	const debut = premier?.type === 'text' ? /^\s*(?:Voir|See)\s+/.exec(premier.value) : null;
	if (!debut) return [];
	const morceaux = [{ type: 'text', value: premier.value.slice(debut[0].length) }, ...suite];
	const liens = morceaux.filter((child) => child.type === 'link');
	const separateurs = morceaux.filter((child) => child.type !== 'link');
	const forme = separateurs.every((child) => child.type === 'text' && /^[\s,.;]*(?:(?:et|and)[\s,.;]*)?$/u.test(child.value));
	return forme ? liens : [];
}

/** Thèmes de la page (ancre, intitulé) pour les pastilles, dans l'ordre. */
function themesDe(nodes) {
	return nodes.flatMap((node) => {
		if (node.data?.faq === 'theme') return [{ id: node.data.hProperties['data-faq-theme'], titre: texte(node.children[0]) }];
		if (estBloc(node)) return themesDe(node.children);
		return [];
	});
}

/** Barre d'outils : filtre (révélé par le script), état, recherche du site, pastilles des thèmes. */
function outils(t, themes) {
	return element(
		'div',
		{ className: ['kb-faq-outils', 'not-content'], 'data-faq-outils': '', 'data-pagefind-ignore': '' },
		[
			element('div', { className: ['kb-faq-filtre'], 'data-faq-filtre': '', hidden: true }, [
				element('label', { htmlFor: 'kb-faq-filtre', className: ['sr-only'] }, [text(t('kb.faq.filtre.label'))]),
				element('input', {
					id: 'kb-faq-filtre',
					type: 'search',
					placeholder: t('kb.faq.filtre.placeholder'),
					autoComplete: 'off',
					spellCheck: 'false',
					enterKeyHint: 'search',
				}),
			]),
			element(
				'p',
				{
					className: ['kb-faq-statut'],
					role: 'status',
					'data-faq-statut': '',
					'data-un': t('kb.faq.resultats_one'),
					'data-plusieurs': t('kb.faq.resultats_other'),
					'data-aucun': t('kb.faq.aucun'),
				},
				[]
			),
			element('div', { className: ['kb-faq-vide'], 'data-faq-vide': '', hidden: true }, [
				element('button', { type: 'button', className: ['kb-faq-bouton', 'kb-faq-bouton--principal'], 'data-kb-search': '' }, [
					text(t('kb.faq.chercherSite')),
				]),
			]),
			element('p', { className: ['sr-only'], role: 'status', 'data-faq-annonce': '' }, []),
			...(themes.length > 0
				? [
						element('nav', { className: ['kb-faq-themes'], 'aria-label': t('kb.faq.themes') }, [
							element(
								'ul',
								{},
								themes.map(({ id, titre }) =>
									element('li', { 'data-faq-pastille': id }, [element('a', { href: `#${id}` }, [text(titre)])])
								)
							),
						]),
					]
				: []),
		]
	);
}

/** Bloc « Vous n'avez pas trouvé ? » : recherche du site (révélée par le script) et guides. */
function aide(t, lien) {
	const liens = [
		['modules', 'kb.faq.aide.modules'],
		['administration', 'kb.faq.aide.administration'],
		['guides/assistant-ia', 'kb.faq.aide.assistant'],
	].flatMap(([path, key]) => {
		const href = lien(path);
		return href ? [element('a', { href, className: ['kb-faq-bouton'] }, [text(t(key))])] : [];
	});
	return element(
		'aside',
		{ className: ['kb-faq-aide', 'not-content'], 'aria-labelledby': 'kb-faq-aide-titre', 'data-pagefind-ignore': '' },
		[
			element('p', { id: 'kb-faq-aide-titre', className: ['kb-faq-aide__titre'] }, [text(t('kb.faq.aide.titre'))]),
			element('p', { className: ['kb-faq-aide__texte'] }, [text(t('kb.faq.aide.texte'))]),
			element('div', { className: ['kb-faq-aide__actions'] }, [
				element(
					'button',
					{ type: 'button', className: ['kb-faq-bouton', 'kb-faq-bouton--principal'], 'data-kb-search': '', hidden: true },
					[text(t('kb.faq.aide.chercher'))]
				),
				...liens,
			]),
		]
	);
}

// ---------- Utilitaires ----------

function element(hName, hProperties, children = [], faq) {
	return { type: 'faqElement', data: { hName, hProperties, ...(faq ? { faq } : {}) }, children };
}

function text(value) {
	return { type: 'text', value };
}

function avecId(node, id) {
	return { ...(node.data ?? {}), hProperties: { ...(node.data?.hProperties ?? {}), id } };
}

/** Texte d'un nœud mdast, comme le textContent du titre HTML (sans le texte alternatif des images). */
export function texte(node) {
	if (node.type === 'text' || node.type === 'inlineCode') return node.value;
	if (node.type === 'image' || node.type === 'imageReference') return '';
	return (node.children ?? []).map(texte).join('');
}

/** Titres contenus dans un nœud (lui compris), dans l'ordre du document. */
function titresDe(node) {
	if (node.type === 'heading') return [node];
	return (node.children ?? []).flatMap(titresDe);
}

function estBloc(node) {
	return node.type === 'mdxJsxFlowElement';
}

function contientQuestion(nodes) {
	return nodes.some((node) => (node.type === 'heading' && node.depth === 3) || (estBloc(node) && contientQuestion(node.children ?? [])));
}

/** Vrai si des nœuds déjà regroupés contiennent un thème ou une question. */
function contientFaq(nodes) {
	return nodes.some((node) => ['theme', 'question'].includes(node.data?.faq) || (estBloc(node) && contientFaq(node.children)));
}

function classesOf(node) {
	const value = node.properties?.className ?? node.properties?.class;
	return Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\s+/) : [];
}

function localeOf(fileURL) {
	const path = fileURL ? fileURLToPath(fileURL) : '';
	const match = /[\\/]docs[\\/]([a-z]{2})[\\/]/.exec(path);
	return match && match[1] in LOCALES ? match[1] : DEFAULT_LOCALE;
}

/** Chaîne de l'interface dans la langue de la page (repli : langue par défaut). */
export function translator(locale) {
	return (key) => {
		const value = STRINGS[locale]?.[key] ?? STRINGS[DEFAULT_LOCALE][key];
		if (value === undefined) throw new Error(`Gabarit FAQ : chaîne « ${key} » absente de src/content/i18n/${DEFAULT_LOCALE}.json.`);
		return value;
	};
}

/** Lien vers une page du site : préfixé en espace client, `undefined` si la page n'y est pas publiée. */
export function internalLink(url, { base = '', published } = {}) {
	const target = localTarget(url);
	if (published && target && !isPublished(target, published)) return undefined;
	return `${base}${url}`;
}
