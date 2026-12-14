import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filtrerFaqClient, indexGuide, internalLink, liensGuide, structurerFaq, translator } from './faq.mjs';

const text = (value) => ({ type: 'text', value });
const link = (url, label) => ({ type: 'link', url, children: [text(label)] });
const p = (...children) => ({ type: 'paragraph', children: children.map((c) => (typeof c === 'string' ? text(c) : c)) });
const h = (depth, label) => ({ type: 'heading', depth, children: [text(label)] });
const interne = (...children) => ({ type: 'mdxJsxFlowElement', name: 'Interne', attributes: [], children });
const esm = { type: 'mdxjsEsm', value: "import Interne from '../Interne.astro';" };

test('FAQ client : retire les questions liées aux rubriques masquées et modules absents', () => {
	const nodes = [h(2, 'Agenda et contacts'), h(3, 'Agenda ?'), p('Voir ', link('/fr/modules/agenda/', 'agenda')), h(3, 'Contacts ?'), p('Voir ', link('/fr/modules/contacts/', 'contacts')), h(2, 'Sécurité'), h(3, 'Données ?'), p('Voir ', link('/fr/securite/donnees/', 'données'))];
	const filtered = filtrerFaqClient(nodes, { published: new Set(['fr/modules/agenda', 'fr/securite/donnees']), hiddenSections: ['securite'], modules: ['agenda'] });
	assert.deepEqual(filtered.filter((node) => node.type === 'heading').map((node) => node.children[0].value), ['Agenda', 'Agenda ?']);
});

test('FAQ client : retire une question si un de ses guides est exclu', () => {
	const nodes = [h(2, 'Réunions'), h(3, 'Comparer ?'), p('Voir ', link('/fr/modules/visio/', 'visio'), ' et ', link('/fr/modules/bigbluebutton/', 'bbb'))];
	assert.deepEqual(filtrerFaqClient(nodes, { published: new Set(['fr/modules/visio']) }), []);
});

/** Transforme une page ; renvoie la sortie et les ancres posées, dans l'ordre. */
function transformer(nodes, lien = (path) => `/fr/${path}`) {
	const ancres = [];
	const sortie = structurerFaq(nodes, { t: translator('fr'), lien, poserAncre: (titre, id) => ancres.push([titre, id]) });
	return { sortie, ancres };
}
const hName = (node) => node.data?.hName;
const props = (node) => node.data?.hProperties ?? {};
/** Premier descendant qui vérifie `test`. */
function trouver(node, test) {
	if (test(node)) return node;
	for (const child of node.children ?? []) {
		const found = trouver(child, test);
		if (found) return found;
	}
	return undefined;
}
const tous = (node, test) => [...(test(node) ? [node] : []), ...(node.children ?? []).flatMap((child) => tous(child, test))];

test('« Voir [A](…) et [B](…). » : deux liens ; autre forme : aucun', () => {
	assert.equal(liensGuide(p('Voir ', link('/fr/a/', 'a'), ' et ', link('/fr/b/', 'b'), '.')).length, 2);
	assert.equal(liensGuide(p('Voir ', link('/fr/a/', 'a'), ', ', link('/fr/b/', 'b'), ' et ', link('/fr/c/', 'c'), '.')).length, 3);
	assert.equal(liensGuide(p('See ', link('/en/a/', 'a'), ' and ', link('/en/b/', 'b'), '.')).length, 2);
	assert.equal(liensGuide(p('Voir ', link('/fr/a/', 'a'))).length, 1);
	assert.deepEqual(liensGuide(p('Voir aussi ', link('/fr/a/', 'a'), '.')), []);
	assert.deepEqual(liensGuide(p('Voir ', link('/fr/a/', 'a'), ' pour le détail.')), []);
	assert.deepEqual(liensGuide(p('Voir ', { type: 'strong', children: [text('a')] }, '.')), []);
	assert.deepEqual(liensGuide(p('Voir la page.')), []);
	assert.deepEqual(liensGuide(p('Il faut voir ', link('/fr/a/', 'a'), '.')), []);
});

test('le renvoi est le dernier paragraphe de la réponse, blocs <Interne> mis à part', () => {
	const voir = p('Voir ', link('/fr/a/', 'a'), '.');
	assert.equal(indexGuide([p('Réponse.'), voir]), 1);
	assert.equal(indexGuide([p('Réponse.'), voir, interne(p('Note.'))]), 1);
	assert.equal(indexGuide([voir, p('Réponse.')]), -1);
	assert.equal(indexGuide([p('Réponse.')]), -1);
});

test('thèmes, questions en accordéons, pied avec « Lire le guide » et « Copier le lien »', () => {
	const note = interne(p('Note interne.'));
	const { sortie, ancres } = transformer([
		esm,
		p('Introduction.'),
		h(2, 'Messagerie'),
		h(3, 'Comment activer un message d’absence ?'),
		p('Dans Paramètres.'),
		p('Voir ', link('/fr/modules/mail/message-absence/', 'activer un message d’absence'), '.'),
		note,
		h(3, 'Peut-on avoir plusieurs signatures ?'),
		p('Oui.'),
		h(2, 'IA'),
		h(3, 'Où trouve-t-on l’IA ?'),
		p('Partout.'),
	]);
	assert.equal(sortie[0], esm, 'les imports restent en tête');
	assert.equal(sortie[1].type, 'paragraph', 'l’introduction reste avant les outils');
	assert.ok(props(sortie[2])['data-faq-outils'] !== undefined, 'barre d’outils avant le premier thème');
	assert.equal(hName(sortie.at(-1)), 'aside', 'bloc « Vous n’avez pas trouvé ? » en dernier');

	assert.deepEqual(
		ancres.map(([, id]) => id),
		['messagerie', 'comment-activer-un-message-dabsence-', 'peut-on-avoir-plusieurs-signatures-', 'ia', 'où-trouve-t-on-lia-'],
		'ancres de github-slugger, dans l’ordre du document'
	);
	const pastilles = tous(sortie[2], (node) => hName(node) === 'a').map((a) => props(a).href);
	assert.deepEqual(pastilles, ['#messagerie', '#ia']);

	const themes = sortie.filter((node) => props(node)['data-faq-theme'] !== undefined);
	assert.equal(themes.length, 2);
	const [absence, signatures] = themes[0].children.filter((node) => hName(node) === 'details');
	assert.equal(hName(absence.children[0]), 'summary');
	assert.equal(absence.children[0].children[0].depth, 3, 'le titre ### reste un titre, dans le <summary>');
	const reponse = absence.children[1];
	assert.equal(reponse.children[0].type, 'paragraph');
	assert.equal(reponse.children[1], note, 'le bloc <Interne> reste dans la réponse');
	const pied = reponse.children.at(-1);
	const guide = trouver(pied, (node) => node.type === 'link');
	assert.equal(guide.url, '/fr/modules/mail/message-absence/');
	assert.ok(trouver(pied, (node) => node.type === 'text' && node.value === 'Lire le guide'));
	assert.ok(trouver(pied, (node) => hName(node) === 'button' && props(node)['data-faq-copier'] !== undefined));
	assert.equal(trouver(signatures, (node) => node.type === 'link'), undefined, 'pas de renvoi : pas de lien');
});

test('question entièrement interne : accordéon dans le bloc <Interne>', () => {
	const { sortie } = transformer([
		h(2, 'Messagerie'),
		h(3, 'Question publique ?'),
		p('Oui.'),
		interne(h(3, 'Question interne ?'), p('Réponse interne.'), p('Voir ', link('/fr/avant-vente/', 'l’avant-vente'), '.')),
		h(3, 'Autre question ?'),
		p('Non.'),
	]);
	const theme = sortie.find((node) => props(node)['data-faq-theme'] !== undefined);
	assert.deepEqual(
		theme.children.map((node) => node.type === 'mdxJsxFlowElement' ? 'Interne' : hName(node) ?? node.type),
		['heading', 'details', 'Interne', 'details']
	);
	const bloc = theme.children[2];
	assert.equal(hName(bloc.children[0]), 'details');
	assert.ok(trouver(bloc, (node) => node.type === 'link' && node.url === '/fr/avant-vente/'));
	// La réponse publique précédente ne récupère pas la question interne.
	assert.equal(theme.children[1].children[1].children.length, 2);
});

test('page sans question : rien ne change', () => {
	assert.equal(transformer([h(2, 'Thème'), p('Texte.')]).sortie, undefined);
});

test('ancres : doublons numérotés, titres internes à une réponse comptés dans l’ordre', () => {
	const { ancres } = transformer([
		h(2, 'Thème'),
		h(3, 'Pourquoi ?'),
		p('Parce que.'),
		interne({ type: 'heading', depth: 4, children: [text('Détail')] }),
		h(3, 'Pourquoi ?'),
		p('Encore.'),
	]);
	assert.deepEqual(ancres.map(([, id]) => id), ['thème', 'pourquoi-', 'détail', 'pourquoi--1']);
});

test('liens du bloc final : préfixés en espace client, omis si la page n’y est pas publiée', () => {
	assert.equal(internalLink('/fr/modules/'), '/fr/modules/');
	const published = new Set(['fr/modules']);
	assert.equal(internalLink('/fr/modules/', { base: '/docaposte', published }), '/docaposte/fr/modules/');
	assert.equal(internalLink('/fr/administration/', { base: '/docaposte', published }), undefined);
	const { sortie } = transformer([h(3, 'Question ?'), p('Réponse.')], (path) => (path === 'modules' ? '/fr/modules/' : undefined));
	const liens = tous(sortie.at(-1), (node) => hName(node) === 'a').map((a) => props(a).href);
	assert.deepEqual(liens, ['/fr/modules/']);
});
