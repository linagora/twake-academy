import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { DOMParser } from '@xmldom/xmldom';

const SVG_ELEMENTS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'title', 'desc']);

export function validateRasterImage(path) {
	const data = readFileSync(path);
	const ext = extname(path).toLowerCase();
	const png = data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
	const jpg = data.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
	const webp = data.subarray(0, 4).toString() === 'RIFF' && data.subarray(8, 12).toString() === 'WEBP';
	const gif = ['GIF87a', 'GIF89a'].includes(data.subarray(0, 6).toString());
	if ((ext === '.png' && png) || (['.jpg', '.jpeg'].includes(ext) && jpg) || (ext === '.webp' && webp) || (ext === '.gif' && gif)) return;
	throw new Error('Signature d’image invalide.');
}

/** Refuse les logos actifs et les fichiers dont la signature ne correspond pas au format. */
export function validateBrandLogo(path) {
	const data = readFileSync(path);
	const ext = extname(path).toLowerCase();
	if (ext === '.png' || ext === '.webp') return validateRasterImage(path);
	if (ext !== '.svg') throw new Error('Logo invalide ou format non pris en charge.');
	const xml = data.toString('utf8');
	if (/<!|<\?|\\/i.test(xml)) throw new Error('Contenu SVG interdit.');
	let invalid = false;
	const doc = new DOMParser({ onError: () => { invalid = true; } }).parseFromString(xml, 'image/svg+xml');
	if (invalid || doc.documentElement?.localName !== 'svg' || doc.documentElement.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('SVG invalide.');
	const visit = (node) => {
		if (node.nodeType !== 1) return;
		if (!SVG_ELEMENTS.has(node.localName) || node.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Élément SVG interdit.');
		for (let i = 0; i < node.attributes.length; i++) {
			const attr = node.attributes.item(i);
			const withoutLocalReferences = attr.value.replace(/url\(\s*#[a-zA-Z_][\w.-]*\s*\)/g, '');
			if (/^on/i.test(attr.name) || ['style', 'href', 'xlink:href'].includes(attr.name.toLowerCase()) || /url\s*\(/i.test(withoutLocalReferences) || /(?:javascript:|data:|https?:|\/\/)/i.test(attr.value) && attr.name !== 'xmlns') throw new Error('Attribut SVG interdit.');
		}
		for (let child = node.firstChild; child; child = child.nextSibling) visit(child);
	};
	visit(doc.documentElement);
}
