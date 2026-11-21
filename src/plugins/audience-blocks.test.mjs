import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audienceBlocksPlugin } from './audience-blocks.mjs';

const CLIENTS = ['docaposte', 'mauritius-telecom'];
const element = (name, attributes = []) => ({ type: 'mdxJsxFlowElement', name, attributes, children: [] });
const id = (value) => ({ type: 'mdxJsxAttribute', name: 'id', value });

/** Passe un nœud au plugin ; vrai s'il est retiré. */
function removed(build, node) {
	const visitors = audienceBlocksPlugin(build, CLIENTS)({ source: '', sourceFormat: 'mdx' });
	let gone = false;
	visitors.mdxJsxFlowElement(node, { removeNode: () => (gone = true) });
	return gone;
}

test('<Client id="docaposte"> gardé dans l’espace Docaposte seulement', () => {
	assert.equal(removed('client:docaposte', element('Client', [id('docaposte')])), false);
	for (const build of ['client:mauritius-telecom', 'public', 'interne']) {
		assert.equal(removed(build, element('Client', [id('docaposte')])), true, build);
	}
});

test('<Interne> retiré des espaces clients, gardé dans l’interne', () => {
	assert.equal(removed('client:docaposte', element('Interne')), true);
	assert.equal(removed('interne', element('Interne')), false);
});

test('<Client> sans id littéral ou avec un client inconnu : échec', () => {
	assert.throws(() => removed('public', element('Client')), /attribut id/);
	const expression = { type: 'mdxJsxAttribute', name: 'id', value: { type: 'mdxJsxAttributeValueExpression', value: 'x' } };
	assert.throws(() => removed('public', element('Client', [expression])), /attribut id/);
	assert.throws(() => removed('public', element('Client', [id('gamma')])), /client inconnu/);
});

test('<Client> dans un .md ou importé sous un autre nom : échec', () => {
	const run = (source, sourceFormat) => audienceBlocksPlugin('public', CLIENTS)({ source, sourceFormat });
	assert.throws(() => run('<Client id="docaposte">x</Client>', 'md'), /\.mdx/);
	assert.throws(() => run("import Reserve from '../../components/Client.astro';", 'mdx'), /sous le nom « Client »/);
});

test('les autres composants ne sont pas touchés', () => {
	assert.equal(removed('public', element('Steps')), false);
});
