// Dimensions des images (PNG, JPEG) et ajustement dans le cadre d'une diapo.

/** Lit largeur et hauteur dans l'en-tête, sans décoder l'image. */
export function dimensionsImage(octets) {
	if (octets[0] === 0x89 && octets[1] === 0x50 && octets[2] === 0x4e && octets[3] === 0x47) {
		const v = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
		return { largeur: v.getUint32(16), hauteur: v.getUint32(20), extension: 'png', type: 'image/png' };
	}
	if (octets[0] === 0xff && octets[1] === 0xd8) {
		let i = 2;
		while (i + 9 < octets.length) {
			if (octets[i] !== 0xff) { i++; continue; }
			const marqueur = octets[i + 1];
			if (marqueur === 0xff) { i++; continue; }
			// SOF0 à SOF15, sauf DHT (C4), JPG (C8) et DAC (CC) : hauteur puis largeur.
			if (marqueur >= 0xc0 && marqueur <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marqueur)) {
				return { largeur: (octets[i + 7] << 8) | octets[i + 8], hauteur: (octets[i + 5] << 8) | octets[i + 6], extension: 'jpg', type: 'image/jpeg' };
			}
			i += 2 + ((octets[i + 2] << 8) | octets[i + 3]);
		}
	}
	throw new Error('Image non prise en charge : PNG ou JPEG attendu');
}

/** L'image entière dans le cadre (unités EMU), proportions gardées, centrée. */
export function ajuster(cadre, { largeur, hauteur }) {
	const echelle = Math.min(cadre.cx / largeur, cadre.cy / hauteur);
	const cx = Math.round(largeur * echelle);
	const cy = Math.round(hauteur * echelle);
	return { x: cadre.x + Math.round((cadre.cx - cx) / 2), y: cadre.y + Math.round((cadre.cy - cy) / 2), cx, cy };
}
