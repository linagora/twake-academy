// Calculs purs : trajet du curseur, recadrage des captures, cadrage des zooms du montage.
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function cursorPath(from, to, n) {
	return Array.from({ length: n }, (_, i) => {
		const k = easeInOutCubic((i + 1) / n);
		return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
	});
}

export const moveDuration = (from, to) => clamp(Math.hypot(to.x - from.x, to.y - from.y) * 0.6, 350, 1200);

export const rectToBox = ([x, y, width, height]) => ({ x, y, width, height });
export const centre = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

export function captureClip(box, { marge = 24, ecran, min = { width: 640, height: 360 } }) {
	const width = Math.min(ecran.width, Math.max(box.width + 2 * marge, min.width));
	const height = Math.min(ecran.height, Math.max(box.height + 2 * marge, min.height));
	const c = centre(box);
	return {
		x: Math.round(clamp(c.x - width / 2, 0, ecran.width - width)),
		y: Math.round(clamp(c.y - height / 2, 0, ecran.height - height)),
		width: Math.round(width),
		height: Math.round(height),
	};
}

/** Zoom du montage (transform-origin 0 0) : la cible occupe au plus 60 % de l'écran, ×1,6 au maximum, sans bord visible. */
export function zoomFor(box, ecran) {
	const scale = clamp(Math.min((0.6 * ecran.width) / box.width, (0.6 * ecran.height) / box.height), 1, 1.6);
	const c = centre(box);
	return {
		scale,
		x: Math.round(clamp(ecran.width / 2 - scale * c.x, ecran.width * (1 - scale), 0)),
		y: Math.round(clamp(ecran.height / 2 - scale * c.y, ecran.height * (1 - scale), 0)),
	};
}
