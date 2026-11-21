// Configuration nginx du site connecté (version interne à la racine, espaces clients sous /<id>/), générée
// depuis les client.yml — docs/superpowers/specs/2026-11-21-connexion-espaces-design.md.
//
// Identités transmises par oauth2-proxy (nginx n'est joignable que par lui ; il retire les en-têtes X-Forwarded-*
// venus du navigateur) :
//   collaborateur (SSO)        : X-Forwarded-Email se termine par @<domaine collaborateurs>, ou groupe collaborateurs ;
//   compte client (htpasswd)   : X-Forwarded-User = identifiant, sans adresse ; son client d'après la table secrète
//                                /etc/nginx/comptes/*.conf (lignes « "identifiant" id-client; ») ;
//   groupe d'un client         : X-Forwarded-Groups (une ligne par groupe, jointes par nginx avec « , »), pour plus tard.

const HEADER = '# Généré par scripts/build-clients.mjs à partir des client.yml : ne pas modifier.';
export const COMPTES_DIR = '/etc/nginx/comptes';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const variable = (id) => id.replaceAll('-', '_');
const byId = (clients) => [...clients].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Expression nginx (map) qui reconnaît `group` comme élément entier de la liste (séparateur « , » ou « ,»). */
export function groupPattern(group) {
	return `"~(^|, ?)${escapeRegex(group)}(,|$)"`;
}

/** Expression nginx (map) qui reconnaît une adresse du domaine collaborateurs, sans tenir compte de la casse. */
export function staffEmailPattern(domain) {
	return `"~*@${escapeRegex(domain)}$"`;
}

/** Niveau http : collaborateur, compte, accès par client, espace d'arrivée, aiguillage. */
export function accessMaps(clients, { staffGroup, staffEmailDomain }) {
	const lines = [
		HEADER,
		// Une clé de map dépasse 32 octets dès 47 caractères d'identifiant : sans cela nginx refuse de démarrer.
		'map_hash_bucket_size 256;',
		'map $http_x_forwarded_email $kb_staff_adresse {', '    default 0;', `    ${staffEmailPattern(staffEmailDomain)} 1;`, '}',
		'map $http_x_forwarded_groups $kb_staff_groupe {', '    default 0;', `    ${groupPattern(staffGroup)} 1;`, '}',
		'map "$kb_staff_adresse$kb_staff_groupe" $kb_staff {', '    default 1;', '    00 0;', '}',
		"# Comptes clients (fichier htpasswd d'oauth2-proxy) : table secrète, absente hors production.",
		"# Seules les sessions sans adresse (formulaire htpasswd) sont lues comme comptes : une session SSO ne l'est jamais,",
		'# même si son identifiant coïncide avec celui d\'un compte client.',
		'map $http_x_forwarded_email $kb_compte_utilisateur {', '    default "";', '    "" $http_x_forwarded_user;', '}',
		'map $kb_compte_utilisateur $kb_compte {', '    default "";', `    include ${COMPTES_DIR}/*.conf;`, '}',
	];
	for (const client of byId(clients)) {
		const v = variable(client.id);
		lines.push(
			`map $http_x_forwarded_groups $kb_groupe_${v} {`, '    default 0;', `    ${groupPattern(client.groupe)} 1;`, '}',
			`map "$kb_staff:$kb_compte:$kb_groupe_${v}" $kb_client_${v} {`,
			'    default 0;',
			'    "~^1:" 1;',
			`    "~^0:${client.id}:" 1;`,
			'    "~:1$" 1;',
			'}'
		);
	}
	// Espace d'arrivée d'une personne qui n'est pas collaborateur : celui de son compte, sinon celui de son premier
	// groupe client (ordre alphabétique des identifiants, stable d'un build à l'autre).
	lines.push('map $http_x_forwarded_groups $kb_espace_groupe {', '    default "";');
	for (const client of byId(clients)) lines.push(`    ${groupPattern(client.groupe)} ${client.id};`);
	lines.push('}');
	lines.push('map "$kb_compte|$kb_espace_groupe" $kb_espace {', '    default "";', '    "~^(?<c>[a-z0-9-]+)\\|" $c;', '    "~^\\|(?<g>[a-z0-9-]+)$" $g;', '}');
	// Langue de l'aiguillage : celle de la page d'où vient la personne (chemin anglais), sinon le français.
	lines.push('map $uri $kb_langue {', '    default fr;', '    "~^/(_espaces/)?en(/|$)" en;', '}');
	// Hors des espaces : "" = collaborateur (accès), /<id>/<langue>/ = espace du client, refus = 403 (y compris
	// pour un compte dont le client n'est pas dans l'image : sinon redirection sans fin vers un espace inexistant).
	const connus = byId(clients).map((client) => client.id).join('|');
	lines.push('map "$kb_staff|$kb_espace" $kb_aiguillage {', '    default refus;', '    "~^1\\|" "";');
	if (connus) lines.push(`    "~^0\\|(?<e>${connus})$" /$e/$kb_langue/;`);
	lines.push('}');
	return `${lines.join('\n')}\n`;
}

/** Niveau server : refus, page de choix, un emplacement par client ; la racine reste la version interne. */
export function spaceLocations(clients) {
	const lines = [
		HEADER,
		'error_page 403 /_refus/index.html;',
		'location = /_refus/index.html {',
		'    internal;',
		'    include /etc/nginx/snippets/security-headers.conf;',
		'}',
		'location ^~ /_espaces/ {',
		'    if ($kb_aiguillage = refus) { return 403; }',
		'    if ($kb_aiguillage) { return 302 $kb_aiguillage; }',
		'    include /etc/nginx/snippets/security-headers.conf;',
		'    add_header Cache-Control "private, no-cache" always;',
		'    try_files $uri $uri/index.html =404;',
		'}',
	];
	for (const client of byId(clients)) {
		lines.push(
			`location ^~ /${client.id}/ {`,
			`    if ($kb_client_${variable(client.id)} = 0) { return 403; }`,
			'    error_page 403 /_refus/index.html;',
			`    error_page 404 /${client.id}/404.html;`,
			'    include /etc/nginx/snippets/security-headers.conf;',
			'    add_header Cache-Control "private, no-cache" always;',
			'    try_files $uri $uri/ $uri.html =404;',
			'}'
		);
	}
	return `${lines.join('\n')}\n`;
}

/** À inclure dans chaque emplacement de la version interne : collaborateurs seulement ; un compte client part vers son espace. */
export function interneGuard() {
	return `${HEADER}\nif ($kb_aiguillage = refus) { return 403; }\nif ($kb_aiguillage) { return 302 $kb_aiguillage; }\n`;
}

const escape = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

const page = (lang, title, body) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<style>
body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f8f8f9; color: #2b2c30; }
header { background: #0a204a; color: #fff; padding: 20px 16px; }
header p { max-width: 720px; margin: 0 auto; font-weight: 700; font-size: 18px; }
main { max-width: 720px; margin: 40px auto; padding: 0 16px; }
h1 { color: #0a204a; font-size: 32px; margin: 0 0 24px; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
a.carte { display: block; padding: 18px 20px; min-height: 44px; background: #fff; border: 1px solid #e5e6e9; border-radius: 16px; color: #0a204a; text-decoration: none; }
a.carte:hover, a.carte:focus-visible { border-color: #0a204a; outline: 2px solid #0a204a; outline-offset: 2px; }
a.carte strong { display: block; font-size: 18px; }
a.carte span { color: #455269; font-size: 14px; }
</style>
</head>
<body><header><p>Twake Academy</p></header><main>${body}</main></body>
</html>
`;

const TEXTES = {
	fr: { titre: 'Choisir un espace', interne: 'Version interne LINAGORA', interneDetail: 'Tout le contenu, blocs internes compris', modules: (n) => `Espace client · ${n} module${n > 1 ? 's' : ''}` },
	en: { titre: 'Choose a space', interne: 'LINAGORA internal version', interneDetail: 'All content, internal blocks included', modules: (n) => `Customer space · ${n} module${n > 1 ? 's' : ''}` },
};

/** Page de choix des espaces (collaborateurs seulement) : version interne, puis un espace par client. */
export function spacesPage(clients, locale = 'fr') {
	const t = TEXTES[locale] ?? TEXTES.fr;
	const carte = (href, titre, detail) => `<li><a class="carte" href="${href}"><strong>${escape(titre)}</strong><span>${escape(detail)}</span></a></li>`;
	const cartes = [
		carte(`/${locale}/`, t.interne, t.interneDetail),
		...byId(clients).map((client) => carte(`/${client.id}/${locale}/`, client.nom[locale] ?? client.nom.fr, t.modules(client.modules.length))),
	].join('\n');
	return page(locale, `${t.titre} · Twake Academy`, `<h1>${t.titre}</h1>\n<ul>\n${cartes}\n</ul>`);
}

/** Page de refus (403) : aucun nom de client. */
export function refusalPage(publicSiteUrl) {
	const home = escape(new URL('/fr/', publicSiteUrl).href);
	return page(
		'fr',
		'Accès refusé · Twake Academy',
		`<h1>Vous n'avez pas accès à cette page</h1>
<p>Votre compte n'ouvre pas cet espace de Twake Academy.</p>
<p lang="en">Your account does not give access to this page.</p>
<p><a href="${home}">Twake Academy, site public</a></p>`
	);
}
