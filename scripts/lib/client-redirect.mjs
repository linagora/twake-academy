/** Reconnaît uniquement la page de redirection statique produite par Astro. */
export function isClientExcludedRedirect(html, clientId, pageId, site = 'https://academy-clients.twake.example') {
	const [locale, ...path] = pageId.split('/');
	if (
		!['fr', 'en'].includes(locale) ||
		!path.length ||
		!/^[a-z0-9-]+$/.test(clientId) ||
		path.some((part) => !/^[a-z0-9-]+$/.test(part))
	)
		return false;
	const destination = `/${clientId}/${locale}/`;
	const source = `/${clientId}/${pageId}/`;
	const canonical = new URL(destination, site).href;
	return (
		html ===
		`<!doctype html><title>Redirecting to: ${destination}</title><meta http-equiv="refresh" content="0;url=${destination}"><meta name="robots" content="noindex"><link rel="canonical" href="${canonical}"><body>\t<a href="${destination}">Redirecting from <code>${source}</code> to <code>${destination}</code></a></body>`
	);
}
