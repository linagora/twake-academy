// Script injecté dans chaque page : curseur dessiné (les déplacements Playwright sont instantanés),
// onde au clic, zones floutées (données réelles) et encadré rouge des captures.
/** Calque injecté ; les sélecteurs CSS du scénario y sont intégrés pour flouter dès la première image de chaque page. */
export const overlayScript = (selecteursInitiaux = []) => `(() => {
	if (window.__kb) return;
	const css = \`
		#kb-layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647; }
		#kb-layer .kb-mask { position: absolute; border-radius: 8px; backdrop-filter: blur(14px); background: rgba(255,255,255,.35); }
		#kb-layer .kb-highlight { position: absolute; border: 3px solid #e2001a; border-radius: 10px; box-shadow: 0 0 0 4px rgba(226,0,26,.18); }
		#kb-cursor { position: absolute; width: 28px; height: 28px; margin: -2px 0 0 -4px; transition: none; }
		#kb-layer .kb-ripple { position: absolute; width: 44px; height: 44px; margin: -22px; border-radius: 50%; border: 3px solid #e2001a; animation: kb-ripple .5s ease-out forwards; }
		@keyframes kb-ripple { from { transform: scale(.3); opacity: .9 } to { transform: scale(1.2); opacity: 0 } }\`;
	const ready = () => {
		const style = document.createElement('style'); style.textContent = css; document.documentElement.append(style);
		const layer = document.createElement('div'); layer.id = 'kb-layer'; document.documentElement.append(layer);
		const masks = document.createElement('div'); const marks = document.createElement('div'); layer.append(masks, marks);
		const cursor = document.createElement('div'); cursor.id = 'kb-cursor';
		cursor.innerHTML = '<svg viewBox="0 0 28 28" width="28" height="28"><path d="M4 2l18 12-8 1.5L18 25l-4 1.8-4-9.4L4 22z" fill="#0a204a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
		cursor.style.left = innerWidth / 2 + 'px'; cursor.style.top = innerHeight / 2 + 'px';
		// Un seul curseur, celui de la page principale : au-dessus d'un cadre (Visio, Docs…), elle ne reçoit plus les
		// mouvements et son curseur restait figé à côté de celui du cadre. Le studio le place lui-même (pointer).
		const principal = window === window.top;
		if (!principal) cursor.style.display = 'none';
		layer.append(cursor);
		addEventListener('pointermove', (e) => { cursor.style.left = e.clientX + 'px'; cursor.style.top = e.clientY + 'px'; }, true);
		addEventListener('pointerdown', (e) => {
			const r = document.createElement('div'); r.className = 'kb-ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
			layer.append(r); setTimeout(() => r.remove(), 600);
		}, true);
		const place = (el, b) => Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.width + 'px', height: b.height + 'px' });
		// Masques : rectangles calculés par le studio, plus les sélecteurs CSS suivis ici à chaque image,
		// pour qu'un contenu réel qui apparaît d'un coup soit flouté dès sa première image.
		let fixes = [];
		let selecteurs = ${JSON.stringify(selecteursInitiaux)};
		let rendu = '';
		const dessiner = () => {
			// Un sélecteur est une chaîne, ou { css, sauf } : la zone des éléments « sauf » posés par-dessus
			// (une fenêtre de dialogue) est découpée du flou, qui couvre tout le reste.
			const suivis = selecteurs.flatMap((s) => {
				const sel = typeof s === 'string' ? s : s.css;
				const sauf = typeof s === 'string' ? [] : [...document.querySelectorAll(s.sauf)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
				return [...document.querySelectorAll(sel)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => {
					const trous = sauf.filter((t) => t.right > r.left && t.left < r.right && t.bottom > r.top && t.top < r.bottom)
						.map((t) => ({ x: t.left - r.left, y: t.top - r.top, width: t.width, height: t.height }));
					return { x: r.x, y: r.y, width: r.width, height: r.height, ...(trous.length ? { trous } : {}) };
				});
			});
			const boxes = [...fixes, ...suivis];
			const cle = JSON.stringify(boxes);
			if (cle !== rendu) {
				rendu = cle;
				masks.replaceChildren(...boxes.map((b) => {
					const m = document.createElement('div'); m.className = 'kb-mask'; place(m, b);
					if (b.trous) {
						const px = (x, y) => Math.round(x) + 'px ' + Math.round(y) + 'px';
						const contour = [px(0, 0), px(b.width, 0), px(b.width, b.height), px(0, b.height), px(0, 0)];
						const trous = b.trous.flatMap((t) => [px(t.x, t.y), px(t.x + t.width, t.y), px(t.x + t.width, t.y + t.height), px(t.x, t.y + t.height), px(t.x, t.y), px(0, 0)]);
						m.style.clipPath = 'polygon(evenodd, ' + [...contour, ...trous].join(', ') + ')';
					}
					return m;
				}));
			}
		};
		const boucle = () => { if (selecteurs.length) dessiner(); requestAnimationFrame(boucle); };
		requestAnimationFrame(boucle);
		new MutationObserver(() => selecteurs.length && dessiner()).observe(document.documentElement, { childList: true, subtree: true, attributes: true });
		window.__kb = {
			setMasks(boxes) { fixes = boxes; dessiner(); },
			setSelectors(liste) { selecteurs = liste; dessiner(); },
			highlight(box) { marks.replaceChildren(); if (box) { const h = document.createElement('div'); h.className = 'kb-highlight'; place(h, { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12 }); marks.append(h); } },
			cursor(visible) { if (principal) cursor.style.display = visible ? '' : 'none'; },
			pointer(x, y) { cursor.style.left = x + 'px'; cursor.style.top = y + 'px'; },
		};
	};
	if (document.documentElement) ready(); else document.addEventListener('DOMContentLoaded', ready, { once: true });
})();`;

export const OVERLAY_SCRIPT = overlayScript();

export const cssRetrait = (selecteurs) => (selecteurs.length ? `${selecteurs.join(', ')} { display: none !important; }` : '');

/** Feuille de style posée dès le chargement de chaque page : éléments réels retirés de l'affichage (pas du compte). */
export const retraitScript = (selecteurs = []) => `(() => {
	const style = document.createElement('style');
	style.textContent = ${JSON.stringify(cssRetrait(selecteurs))};
	const poser = () => (document.head ?? document.documentElement).appendChild(style);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poser); else poser();
})()`;
