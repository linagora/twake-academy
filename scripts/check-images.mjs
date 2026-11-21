// Les images publiées ne doivent contenir aucune métadonnée (EXIF, XMP, IPTC) : lieu, appareil, logiciel…
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const IMAGE = /\.(png|jpe?g|webp|avif)$/i;
const BLOCKS = [
	['exif', 'EXIF'],
	['xmp', 'XMP'],
	['iptc', 'IPTC'],
];

export function metadataProblems(meta) {
	return BLOCKS.filter(([key]) => meta[key]).map(([, label]) => label);
}

async function* walk(dir) {
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) yield* walk(path);
		else if (IMAGE.test(entry.name)) yield path;
	}
}

export async function scanImages(dirs) {
	const found = [];
	for (const dir of dirs) {
		for await (const file of walk(dir)) {
			const problems = metadataProblems(await sharp(file).metadata());
			if (problems.length) found.push({ file, problems });
		}
	}
	return found;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const dirs = process.argv.slice(2);
	const found = await scanImages(dirs.length ? dirs : ['src/content/docs', 'src/assets', 'presentation']);
	for (const { file, problems } of found) console.error(`  ${file} : ${problems.join(', ')}`);
	if (found.length) {
		console.error(`check:images ÉCHEC — ${found.length} image(s) avec métadonnées. Les réenregistrer sans métadonnées (sharp, ou exiftool -all=).`);
		process.exit(1);
	}
	console.log('check:images OK — aucune métadonnée dans les images publiées.');
}
