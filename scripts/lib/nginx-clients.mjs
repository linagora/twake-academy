// Configuration nginx des espaces clients, générée depuis les client.yml
// (docs/superpowers/specs/2026-11-21-espaces-clients-design.md § 3).
//
// L'accès se décide sur l'en-tête X-Forwarded-Groups, posé
// par oauth2-proxy (une ligne par groupe, que nginx joint avec « , » ; une seule ligne séparée par des virgules convient aussi), ou par le simulateur de SSO en démonstration. nginx n'est joignable que par
// ce proxy, qui retire tout en-tête de ce nom envoyé par le navigateur.

const HEADER = '# Généré par scripts/build-clients.mjs à partir des client.yml : ne pas modifier.';

/** Expression nginx (map) qui reconnaît `group` comme élément entier de la liste (séparateur « , » ou « ,»). */
export function groupPattern(group) {
	return `"~(^|, ?)${group.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(,|$)"`;
}

const variable = (id) => `$kb_client_${id.replaceAll('-', '_')}`;
const byId = (clients) => [...clients].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Niveau http : accès du groupe LINAGORA, une variable d'accès par client (1 = autorisé), page d'arrivée. */
export function accessMaps(clients, staffGroup) {
	const lines = [HEADER, 'map $http_x_forwarded_groups $kb_staff {', '    default 0;', `    ${groupPattern(staffGroup)} 1;`, '}'];
	for (const client of byId(clients)) {
		lines.push(`map $http_x_forwarded_groups ${variable(client.id)} {`, '    default $kb_staff;', `    ${groupPattern(client.groupe)} 1;`, '}');
	}
	// Première règle qui correspond : ordre alphabétique des identifiants, stable d'un build à l'autre.
	lines.push('map $http_x_forwarded_groups $kb_home {', '    default "";');
	for (const client of byId(clients)) lines.push(`    ${groupPattern(client.groupe)} /${client.id}/fr/;`);
	lines.push('}');
	return `${lines.join('\n')}\n`;
}

/** Niveau server : arrivée sur /, liste des espaces (LINAGORA), un emplacement par client. */
export function accessLocations(clients) {
	const lines = [
		HEADER,
		'location = / {',
		'    if ($kb_staff) { return 302 /_espaces/; }',
		'    if ($kb_home) { return 302 $kb_home; }',
		'    return 403;',
		'}',
		'location /_espaces/ {',
		'    if ($kb_staff = 0) { return 403; }',
		'    include /etc/nginx/snippets/security-headers.conf;',
		'    add_header Cache-Control "private, no-cache" always;',
		'    try_files $uri $uri/index.html =404;',
		'}',
	];
	for (const client of byId(clients)) {
		lines.push(
			`location /${client.id}/ {`,
			`    if (${variable(client.id)} = 0) { return 403; }`,
			'    include /etc/nginx/snippets/security-headers.conf;',
			`    error_page 404 /${client.id}/404.html;`,
			'    add_header Cache-Control "private, no-cache" always;',
			'    try_files $uri $uri/ $uri.html =404;',
			'}'
		);
	}
	return `${lines.join('\n')}\n`;
}

const escape = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

const page = (title, body) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<style>
body { margin: 0; font-family: system-ui, sans-serif; background: #f6f7fb; color: #0a204a; }
main { max-width: 640px; margin: 64px auto; padding: 0 16px; }
a { color: #0a204a; font-weight: 600; }
li { margin: 12px 0; font-size: 18px; }
</style>
</head>
<body><main>${body}</main></body>
</html>
`;

/** Liste des espaces, servie au seul groupe LINAGORA. */
export function spacesPage(clients) {
	const items = byId(clients).map((client) => `<li><a href="/${client.id}/fr/">${escape(client.nom.fr)}</a></li>`).join('\n');
	return page('Espaces clients · Twake Academy', `<h1>Espaces clients</h1>\n<ul>\n${items}\n</ul>`);
}

/** Page de refus (403) : aucun nom de client. */
export function refusalPage(publicSiteUrl) {
	const home = escape(new URL('/fr/', publicSiteUrl).href);
	return page(
		'Accès refusé · Twake Academy',
		`<h1>Vous n'avez pas accès à cet espace</h1>
<p>Votre compte n'est rattaché à aucun espace client de Twake Academy, ou pas à celui-ci.</p>
<p lang="en">Your account has no access to this space.</p>
<p><a href="${home}">Twake Academy, site public</a></p>`
	);
}
