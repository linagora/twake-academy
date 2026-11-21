/**
 * Plugin Sätteri (mdast) : une image seule dans son paragraphe et dotée d'un titre
 * (`![description](./capture.png "Légende")`) devient une figure, le titre en légende sous l'image.
 * La description (texte alternatif) reste celle de l'image ; le titre ne sert plus d'infobulle.
 */
export function figureCaptionsPlugin() {
	return () => ({
		name: 'twake-figure-captions',
		image(node, ctx) {
			const legende = node.title?.trim();
			if (!legende) return;
			const paragraphe = ctx.parent(node);
			if (paragraphe?.type !== 'paragraph' || paragraphe.children.length !== 1) return;
			ctx.setProperty(node, 'title', null);
			ctx.setProperty(paragraphe, 'data', { hName: 'figure', hProperties: { className: ['kb-figure'] } });
			ctx.appendChild(paragraphe, {
				type: 'legende',
				data: { hName: 'figcaption' },
				children: [{ type: 'text', value: legende }],
			});
		},
	});
}
