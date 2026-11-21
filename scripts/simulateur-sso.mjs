#!/usr/bin/env node
// PROTOTYPE — simulateur de SSO pour la démonstration des espaces clients
// (docs/superpowers/specs/2026-11-21-espaces-clients-design.md § 3).
// Il fait confiance à un simple cookie : jamais dans une image ni en production.
//
// Usage : node scripts/simulateur-sso.mjs
//   KB_UPSTREAM (défaut http://127.0.0.1:8080), KB_PORT (4330), KB_PERSONAS (dist/clients-config/personas.json)
//   KB_HOST (défaut 127.0.0.1 ; 0.0.0.0 dans le conteneur)
import { createServer, request } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const COOKIE = 'kb_persona';

export function createSimulator({ upstream, personas }) {
	const byKey = new Map(personas.map((persona) => [persona.cle, persona]));
	const target = new URL(upstream);

	return createServer((req, res) => {
		const url = new URL(req.url, 'http://simulateur');
		const persona = byKey.get(readCookie(req.headers.cookie));

		if (url.pathname === '/oauth2/sign_in') return send(res, 200, signInPage(personas), 'text/html; charset=utf-8');
		if (url.pathname === '/oauth2/start') {
			const chosen = byKey.get(url.searchParams.get('persona') ?? '');
			if (!chosen) return send(res, 400, 'Personne inconnue.', 'text/plain; charset=utf-8');
			res.writeHead(302, { Location: '/', 'Set-Cookie': `${COOKIE}=${encodeURIComponent(chosen.cle)}; Path=/; HttpOnly; SameSite=Lax` });
			return res.end();
		}
		if (url.pathname === '/oauth2/sign_out') {
			res.writeHead(302, { Location: '/oauth2/sign_in', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` });
			return res.end();
		}
		if (url.pathname === '/oauth2/userinfo') {
			if (!persona) return send(res, 401, '{}', 'application/json');
			const user = { email: persona.email, user: persona.utilisateur, preferredUsername: persona.nom, groups: persona.groupes };
			return send(res, 200, JSON.stringify(user), 'application/json');
		}
		if (!persona) {
			res.writeHead(302, { Location: '/oauth2/sign_in' });
			return res.end();
		}

		// Aucun en-tête d'identité venu du navigateur ne passe : seuls ceux de la personne choisie.
		const headers = Object.fromEntries(
			Object.entries(req.headers).filter(([name]) => !name.startsWith('x-forwarded-') && !name.startsWith('x-auth-request-'))
		);
		headers.host = target.host;
		headers['x-forwarded-user'] = persona.utilisateur;
		if (persona.email) headers['x-forwarded-email'] = persona.email;
		headers['x-forwarded-preferred-username'] = encodeURIComponent(persona.nom);
		// Une ligne d'en-tête par groupe, comme oauth2-proxy (nginx les joint avec « , »).
		if (persona.groupes.length > 0) headers['x-forwarded-groups'] = persona.groupes;

		const proxied = request({ hostname: target.hostname, port: target.port, path: req.url, method: req.method, headers }, (upstreamRes) => {
			res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
			upstreamRes.pipe(res);
		});
		proxied.on('error', () => send(res, 502, 'nginx injoignable.', 'text/plain; charset=utf-8'));
		req.pipe(proxied);
	});
}

function readCookie(header = '') {
	const pair = header.split(';').map((part) => part.trim().split('=')).find(([name]) => name === COOKIE);
	return pair ? decodeURIComponent(pair[1] ?? '') : undefined;
}

function send(res, status, body, type) {
	res.writeHead(status, { 'Content-Type': type });
	res.end(body);
}

const escape = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

function signInPage(personas) {
	const items = personas
		.map((persona) => `<li><a href="/oauth2/start?persona=${encodeURIComponent(persona.cle)}">${escape(persona.nom)}</a> · ${escape(persona.organisation)}</li>`)
		.join('\n');
	return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Se connecter en tant que… · simulateur (prototype)</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#f6f7fb;color:#0a204a}main{max-width:640px;margin:64px auto;padding:0 16px}li{margin:14px 0;font-size:18px}a{color:#0a204a;font-weight:600}</style>
</head><body><main>
<h1>Se connecter en tant que…</h1>
<p>Simulateur de SSO du prototype des espaces clients : aucune authentification réelle.</p>
<ul>
${items}
</ul>
</main></body></html>
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const personas = JSON.parse(readFileSync(process.env.KB_PERSONAS ?? 'dist/clients-config/personas.json', 'utf8'));
	const port = Number(process.env.KB_PORT ?? 4330);
	const host = process.env.KB_HOST ?? '127.0.0.1';
	createSimulator({ upstream: process.env.KB_UPSTREAM ?? 'http://127.0.0.1:8080', personas }).listen(port, host, () => {
		console.log(`Simulateur de SSO (prototype) : http://${host}:${port}/oauth2/sign_in`);
	});
}
