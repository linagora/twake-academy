import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isClientExcludedRedirect } from './client-redirect.mjs';

const html =
	'<!doctype html><title>Redirecting to: /exemple/fr/</title><meta http-equiv="refresh" content="0;url=/exemple/fr/"><meta name="robots" content="noindex"><link rel="canonical" href="https://academy-clients.twake.example/exemple/fr/"><body>\t<a href="/exemple/fr/">Redirecting from <code>/exemple/fr/modules/chat/</code> to <code>/exemple/fr/</code></a></body>';

test('seule une redirection Astro exacte vers l’accueil du client est acceptée', () => {
	assert.equal(isClientExcludedRedirect(html, 'exemple', 'fr/modules/chat'), true);
	assert.equal(isClientExcludedRedirect(html + '<p>contenu privé</p>', 'exemple', 'fr/modules/chat'), false);
	assert.equal(
		isClientExcludedRedirect(html.replaceAll('/exemple/fr/', '/autre/fr/'), 'exemple', 'fr/modules/chat'),
		false,
	);
	assert.equal(isClientExcludedRedirect(html, 'exemple', 'fr/modules/mail'), false);
});
