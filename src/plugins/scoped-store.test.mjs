import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopedStore } from './scoped-store.mjs';

const entry = (id, data = { audience: 'public' }) => ({ id, data });

function store(ids = []) {
	const map = new Map(ids.map((id) => [id, entry(id)]));
	return {
		map,
		set: (item) => (map.set(item.id, item), true),
		delete: (id) => map.delete(id),
		get: (id) => map.get(id),
		keys: () => map.keys(),
		entries: () => map.entries(),
		values: () => map.values(),
	};
}

const visibleIfPublicOrClient = (item) => ['public', 'client:docaposte'].includes(item.data.audience);

test('chaque chargeur ne voit que ses propres entrées', () => {
	const base = store(['fr/modules/mail', 'fr/mon-espace']);
	const common = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: false });
	const own = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: true });
	assert.deepEqual([...common.keys()], ['fr/modules/mail']);
	assert.deepEqual([...own.keys()], ['fr/mon-espace']);
	assert.deepEqual([...own.entries()].map(([id]) => id), ['fr/mon-espace']);
});

test('une page réservée reçoit l’audience du build', () => {
	const base = store();
	const own = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: true });
	own.set(entry('fr/mon-espace', { audience: 'interne' }));
	assert.equal(base.map.get('fr/mon-espace').data.audience, 'client:docaposte');
});

test('une entrée invisible n’est pas enregistrée', () => {
	const base = store();
	const common = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: false });
	assert.equal(common.set(entry('fr/avant-vente', { audience: 'interne' })), false);
	assert.equal(base.map.has('fr/avant-vente'), false);
});

test('une page commune sous mon-espace/ fait échouer le build', () => {
	const common = scopedStore(store(), { build: 'public', visible: () => true, clientPages: false });
	assert.throws(() => common.set(entry('fr/mon-espace/x')), /réservé aux pages des clients/);
});
