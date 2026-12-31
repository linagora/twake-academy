import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClientHtml } from './html.mjs';

test('accepte les éléments et les balises dynamiques autorisés', () => {
	const result = parseClientHtml('<section><h1>Bonjour {{ client.nom }}</h1><a href="{{ instance:mail }}">Mail</a><twake-modules></twake-modules></section>');
	assert.equal(result.childNodes[0].tagName, 'section');
});

test('accepte la variante de recherche du haut de page', () => {
	const result = parseClientHtml('<twake-search variant="hero"></twake-search>');
	assert.equal(result.childNodes[0].attrs[0].value, 'hero');
});

test('accepte le composant des vidéos de l’accueil', () => {
	const result = parseClientHtml('<twake-home-videos title="Vidéos"></twake-home-videos>');
	assert.equal(result.childNodes[0].tagName, 'twake-home-videos');
});

test('accepte les liens de contact simples et refuse les paramètres injectés', () => {
	assert.doesNotThrow(() => parseClientHtml('<a href="mailto:support@twake.app">Support</a><a href="tel:+33972213475">Téléphone</a>'));
	assert.throws(() => parseClientHtml('<a href="mailto:support@twake.app?bcc=autre@example.com">Support</a>'));
});

test('refuse les éléments et les attributs actifs', () => {
	for (const html of [
		'<script>alert(1)</script>', '<iframe src="https://example.com"></iframe>', '<form></form>',
		'<svg><script>alert(1)</script></svg>', '<img src="media/a.png" onerror="alert(1)">',
		'<a href="javascript:alert(1)">lien</a>', '<a href="&#x6a;avascript:alert(1)">lien</a>',
		'<img src="../autre-client/logo.png">', '<div style="position:fixed"></div>',
		'<img src="//example.com/a.png">', '<img src="data:image/svg+xml,test">',
	]) assert.throws(() => parseClientHtml(html), undefined, html);
});
