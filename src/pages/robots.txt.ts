// robots.txt propre à chaque version : la publique s'indexe (avec son sitemap), l'interne jamais.
import type { APIRoute } from 'astro';
import { BUILD, SITE_URLS } from '../config/site';

export const GET: APIRoute = () =>
	new Response(
		BUILD === 'public'
			? `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap-index.xml', SITE_URLS.public).href}\n`
			: 'User-agent: *\nDisallow: /\n',
		{ headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
	);
