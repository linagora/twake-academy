import { isClientPageId } from '../config/clients.mjs';
import { sansDiaposHorsInterne } from '../lib/presentation/audience.mjs';

/**
 * Vue du store de contenu pour l'un des deux chargeurs de la collection `docs` :
 * pages communes (src/content/docs/) ou pages réservées du client (clients/<id>/docs/).
 *
 * Le chargeur glob d'Astro supprime à la fin les entrées qu'il n'a pas vues : chacun ne
 * voit donc que les siennes. Seules les entrées visibles dans le build sont enregistrées ;
 * une page réservée reçoit l'audience du build (`client:<id>`).
 */
export function scopedStore(store, { build, visible, clientPages }) {
	const own = (id) => isClientPageId(id) === clientPages;
	return new Proxy(store, {
		get(target, prop) {
			if (prop === 'set') {
				return (entry) => {
					if (!own(entry.id)) {
						throw new Error(
							`« ${entry.id} » : le dossier mon-espace/ est réservé aux pages des clients (clients/<id>/docs/).`
						);
					}
					const data = clientPages ? { ...entry.data, audience: build } : entry.data;
					if (visible({ ...entry, data })) return target.set({ ...entry, data: sansDiaposHorsInterne(data, build) });
					target.delete(entry.id);
					return false;
				};
			}
			if (prop === 'keys') return () => [...target.keys()].filter(own)[Symbol.iterator]();
			if (prop === 'entries') return () => [...target.entries()].filter(([id]) => own(id))[Symbol.iterator]();
			if (prop === 'values') return () => [...target.entries()].filter(([id]) => own(id)).map(([, item]) => item)[Symbol.iterator]();
			const value = Reflect.get(target, prop, target);
			return typeof value === 'function' ? value.bind(target) : value;
		},
	});
}
