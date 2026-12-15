import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isolateClientCss } from './css.mjs';

test('préfixe chaque sélecteur y compris dans les media queries', () => {
	const css = isolateClientCss('.carte, .titre { color: red } @media (max-width: 700px) { p { color: blue } }');
	assert.match(css, /\.custom-client-home \.carte/);
	assert.match(css, /\.custom-client-home \.titre/);
	assert.match(css, /\.custom-client-home p/);
});

test('refuse les règles et valeurs qui peuvent sortir du contenu', () => {
	for (const css of ['body { color: red }', ':root { color: red }', '.a:has(body) { color: red }', '.a + .b { color: red }', '@import "https://example.com/a.css";', '.a { background: url(x) }', '.a { position: fixed }', '.a { z-index: 999 }', '.a { margin-top: -50px }', '.a { --x: red }', '@keyframes x { from { opacity: 0 } }']) {
		assert.throws(() => isolateClientCss(css), undefined, css);
	}
});
