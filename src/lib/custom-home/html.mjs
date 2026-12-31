import parse5 from 'parse5';

// Ce contrat est volontairement restrictif. Il sera étendu avec chaque composant
// dont le rendu et les paramètres auront été vérifiés.
const ELEMENTS = new Set([
	'a', 'article', 'aside', 'b', 'blockquote', 'br', 'button', 'code', 'dd', 'div', 'dl', 'dt',
	'em', 'figcaption', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'li',
	'nav', 'ol', 'p', 'picture', 'section', 'small', 'source', 'span', 'strong', 'ul',
	'twake-home-videos', 'twake-client-logo', 'twake-module-icon', 'twake-module-actions', 'twake-modules', 'twake-search',
]);
const GLOBAL_ATTRIBUTES = new Set(['class', 'id', 'lang', 'dir', 'title', 'role', 'hidden', 'data-twake-requires']);
const ELEMENT_ATTRIBUTES = {
	a: new Set(['href', 'target', 'rel']),
	button: new Set(['type']),
	img: new Set(['src', 'alt', 'width', 'height', 'loading']),
	source: new Set(['srcset', 'type', 'media']),
	'twake-module-icon': new Set(['module', 'size']),
	'twake-module-actions': new Set(['module']),
	'twake-modules': new Set(['columns']),
	'twake-search': new Set(['variant']),
};

function safeUrl(value) {
	const trimmed = value.trim();
	if (/^\{\{\s*(?:instance:[a-z0-9-]+|page:[a-z0-9/-]+)\s*\}\}$/.test(trimmed)) return true;
	if (!trimmed || /[\u0000-\u0020\u007f\\]/.test(trimmed)) return false;
	if (/^mailto:[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(trimmed)) return true;
	if (/^tel:\+?[0-9]{6,15}$/i.test(trimmed)) return true;
	if (trimmed.startsWith('#')) return /^#[a-zA-Z][\w:.-]*$/.test(trimmed);
	if (/^https:\/\//i.test(trimmed)) {
		try { return new URL(trimmed).protocol === 'https:'; } catch { return false; }
	}
	return /^media\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(trimmed) && !trimmed.split('/').includes('..');
}

/** Analyse un fragment HTML non fiable. Aucun rendu ne doit contourner cette validation. */
export function parseClientHtml(html) {
	if (typeof html !== 'string') throw new TypeError('Fragment HTML attendu.');
	const errors = [];
	const fragment = parse5.parseFragment(html, { onParseError: (error) => errors.push(error.code) });
	if (errors.length) throw new Error(`HTML invalide : ${errors[0]}`);
	function validate(node) {
		if (node.nodeName === '#text' || node.nodeName === '#comment') return;
		if (node.nodeName !== '#document-fragment') {
			const tag = node.tagName;
			if (!ELEMENTS.has(tag) || node.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
				throw new Error(`Élément HTML interdit : ${tag ?? node.nodeName}`);
			}
			for (const { name, value } of node.attrs) {
				if (!GLOBAL_ATTRIBUTES.has(name) && !/^aria-[a-z-]+$/.test(name) && !ELEMENT_ATTRIBUTES[tag]?.has(name)) {
					throw new Error(`Attribut HTML interdit : ${name}`);
				}
				if (['href', 'src'].includes(name) && !safeUrl(value)) throw new Error(`Adresse interdite : ${value}`);
				if (name === 'srcset') throw new Error('L’attribut srcset n’est pas encore pris en charge.');
				if (name === 'target' && value !== '_blank' && value !== '_self') throw new Error('Cible de lien interdite.');
			}
		}
		for (const child of node.childNodes ?? []) validate(child);
	}
	validate(fragment);
	return fragment;
}
