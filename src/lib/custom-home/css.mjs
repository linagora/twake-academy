import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

/** Limite les règles CSS au contenu personnalisé et refuse les constructions non isolables. */
export function isolateClientCss(css) {
	if (/[<>\\]/.test(css)) throw new Error('Caractère interdit dans la feuille CSS.');
	const root = postcss.parse(css);
	root.walkAtRules((rule) => {
		if (!['media', 'supports'].includes(rule.name.toLowerCase())) {
			throw rule.error(`Règle CSS interdite : @${rule.name}`);
		}
	});
	root.walkDecls((decl) => {
		const property = decl.prop.toLowerCase();
		const value = decl.value.toLowerCase();
		if (property.startsWith('--') || ['all', 'position', 'z-index', 'inset', 'top', 'left', 'right', 'bottom', 'transform', 'translate', 'scale', 'rotate', 'content', 'animation', 'animation-name'].includes(property) || /(?:url|var|image-set)\s*\(/i.test(value)) {
			throw decl.error(`Propriété ou valeur CSS interdite : ${decl.prop}`);
		}
		if ((property.startsWith('margin') || property === 'text-indent') && /(^|\s)-\d/.test(value)) {
			throw decl.error(`Valeur négative interdite : ${decl.prop}`);
		}
	});
	root.walkRules((rule) => {
		rule.selector = selectorParser((selectors) => {
			selectors.each((selector) => {
				selector.walk((node) => {
					if (node.type === 'tag' && ['html', 'body'].includes(node.value.toLowerCase())) throw rule.error('Sélecteur global interdit.');
					if (node.type === 'pseudo' && [':root', ':has', ':global', ':host', ':host-context'].includes(node.value.toLowerCase())) throw rule.error('Pseudo-classe interdite.');
					if (node.type === 'combinator' && (node.value.trim() === '+' || node.value.trim() === '~')) throw rule.error('Sélecteur voisin interdit.');
					if (node.type === 'nesting') throw rule.error('Sélecteur imbriqué interdit.');
				});
				if (selector.first) selector.first.spaces.before = '';
				selector.prepend(selectorParser.combinator({ value: ' ' }));
				selector.prepend(selectorParser.className({ value: 'custom-client-home' }));
			});
		}).processSync(rule.selector);
	});
	return root.toString();
}
