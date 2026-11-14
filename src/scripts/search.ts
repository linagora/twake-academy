/**
 * Ouvre la recherche Pagefind de Starlight (sa boîte de dialogue est rendue dans
 * l'en-tête) et, si demandé, y saisit une requête.
 */
export function openSearch(query?: string) {
	// Ouverture différée : Starlight ferme sa boîte de dialogue au premier clic reçu hors de
	// celle-ci ; le clic qui a déclenché l'ouverture ne doit plus être en cours de propagation.
	setTimeout(() => {
		document.querySelector<HTMLButtonElement>('site-search button[data-open-modal]')?.click();
		if (query) fillQuery(query);
	});
}

function fillQuery(query: string) {
	const started = performance.now();
	const fill = () => {
		const input = document.querySelector<HTMLInputElement>('#starlight__search input');
		if (input) {
			input.value = query;
			input.dispatchEvent(new Event('input', { bubbles: true }));
			input.focus();
		} else if (performance.now() - started < 3000) {
			requestAnimationFrame(fill);
		}
	};
	requestAnimationFrame(fill);
}

/** Branche les boutons `[data-kb-search]` (avec `data-query` facultatif). */
export function bindSearchButtons(root: ParentNode = document) {
	root.querySelectorAll<HTMLElement>('[data-kb-search]').forEach((button) => {
		if (button.dataset.kbSearchBound) return;
		button.dataset.kbSearchBound = 'true';
		button.addEventListener('click', () => openSearch(button.dataset.query));
	});
}
