#!/usr/bin/env node
// Génère la présentation Twake.ai depuis les pages du site.
//   npm run presentation -- --langue fr|en [--parties workplace,architecture] [--sortie fichier.pptx]
// Défaut : dist/presentation/twake-ai-<langue>.pptx. Les diapos anglaises manquantes sont reprises en français (signalé).
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parse as lireYaml } from 'yaml';
import { z } from 'astro/zod';
import { diaposSchema } from '../src/lib/presentation/schema.mjs';
import { resoudrePlan } from '../src/lib/presentation/manifeste.mjs';
import { chargerRessources } from '../src/lib/presentation/ressources.mjs';
import { genererPresentation } from '../src/lib/presentation/generer.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Pages qui portent des diapos : Map « fr/modules/mail » → { diapos, module, dossier }. */
export async function lirePages(racine = RACINE) {
	const pages = new Map();
	const base = join(racine, 'src/content/docs');
	for (const fichier of (await readdir(base, { recursive: true })).map((f) => f.replaceAll('\\', '/')).sort()) {
		if (!/\.mdx?$/.test(fichier)) continue;
		const entete = /^---\r?\n([\s\S]*?)\r?\n---/.exec(await readFile(join(base, fichier), 'utf8'));
		const data = entete ? (lireYaml(entete[1]) ?? {}) : {};
		if (!data.diapos) continue;
		const r = diaposSchema.safeParse(data.diapos);
		if (!r.success) throw new Error(`${fichier} : diapos invalides\n${z.prettifyError(r.error)}`);
		const [langue] = fichier.split('/');
		let cle = fichier.replace(/\.mdx?$/, '').replace(/\/index$/, '');
		if (cle === langue) cle = `${langue}/index`;
		pages.set(cle, { diapos: r.data, module: data.module, dossier: `src/content/docs/${dirname(fichier)}` });
	}
	return pages;
}

export async function construirePresentation({ racine = RACINE, langue, parties }) {
	const lireTexte = (c) => readFile(join(racine, c), 'utf8');
	const plan = lireYaml(await lireTexte('presentation/plan.yml'));
	const textes = lireYaml(await lireTexte('presentation/textes.yml'))[langue];
	if (!textes) throw new Error(`presentation/textes.yml : langue « ${langue} » absente`);
	const { diapos, replis } = resoudrePlan({ plan, pages: await lirePages(racine), langue, parties });
	const chargees = await chargerRessources(diapos, async (c) => new Uint8Array(await readFile(join(racine, c))));
	let commit = 'inconnu';
	try {
		commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
	} catch {}
	const octets = await genererPresentation({
		gabarits: new Uint8Array(await readFile(join(racine, 'presentation/gabarits.pptx'))),
		diapos: chargees,
		textes,
		meta: { titre: textes.titre_document, langue, date: new Date(), commit },
	});
	return { octets, replis };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { values } = parseArgs({ options: { langue: { type: 'string', default: 'fr' }, parties: { type: 'string' }, sortie: { type: 'string' } } });
	const sortie = values.sortie ?? `dist/presentation/twake-ai-${values.langue}.pptx`;
	try {
		const { octets, replis } = await construirePresentation({ langue: values.langue, parties: values.parties?.split(',').map((p) => p.trim()) });
		await mkdir(dirname(sortie), { recursive: true });
		await writeFile(sortie, octets);
		if (replis.length) console.warn(`Diapos reprises en français (page ${values.langue} absente ou incomplète) : ${replis.join(', ')}`);
		console.log(`Présentation écrite : ${sortie}`);
	} catch (erreur) {
		console.error(erreur.message);
		process.exit(1);
	}
}
