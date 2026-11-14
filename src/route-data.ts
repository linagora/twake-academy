// Middleware de route Starlight : ajoute « Démos vidéo » à la table des matières
// des pages qui affichent le composant <Videos /> (son titre est rendu par le composant,
// pas par le Markdown, donc Starlight ne le voit pas).
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { hasVideoSection } from './lib/videos';

export const onRequest = defineRouteMiddleware((context) => {
	const route = context.locals.starlightRoute;
	if (!route.toc || !hasVideoSection(route.entry.data)) return;
	if (!route.entry.body?.includes('<Videos')) return;
	const index = route.toc.items[0]?.slug === '_top' ? 1 : 0;
	route.toc.items.splice(index, 0, {
		depth: 2,
		slug: 'demos-video',
		text: context.locals.t('kb.videos.title'),
		children: [],
	});
});
