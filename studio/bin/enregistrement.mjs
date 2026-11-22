// studio/bin/enregistrement.mjs
// npm run enregistrement -- mcp/demo-hermes --langue fr
// Tire le rush.mp4 et ses repères de l'enregistrement d'écran du scénario (out/<id>/<langue>/<fichier>, fait hors du
// studio) : zone gardée, masques, passages calés sur les voix ; puis npm run montage. Relire chaque image avant livraison.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { outDir, SCREEN } from '../lib/config.mjs';
import { argumentsFfmpeg, chronologieEnregistrement } from '../lib/enregistrement.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';

const run = promisify(execFile);
const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' } } });
const [id] = positionals;
const locale = values.langue;
const scenario = localiser(await loadScenario(id), locale);
if (!scenario.enregistrement) throw new Error(`${id} : pas d'enregistrement (npm run tournage ou npm run animation)`);
const sortie = outDir(id, locale);
const { fichier, cadre, masques = [] } = scenario.enregistrement;
const source = join(sortie, fichier);
if (!existsSync(source)) throw new Error(`Enregistrement absent : ${source}`);
const fichierVoix = join(sortie, 'voix.json');
const voix = existsSync(fichierVoix) ? JSON.parse(await readFile(fichierVoix, 'utf8')) : {};
if (!Object.keys(voix).length) console.log('Pas de voix générée : durées du scénario.');
const etapes = chronologieEnregistrement({ etapes: scenario.etapes, voix, cadre, ecran: SCREEN });

await run('ffmpeg', argumentsFfmpeg({ fichier: source, etapes, cadre, masques, ecran: SCREEN, sortie: join(sortie, 'rush.mp4') }), { maxBuffer: 64 * 1024 * 1024 });
const reperes = etapes.map(({ source: _s, fige: _f, efface: _e, ...e }) => e);
await writeFile(join(sortie, 'reperes.json'), JSON.stringify({ scenario: id, locale, ecran: SCREEN, etapes: reperes }, null, '\t'));
console.log(`Rush : ${join(sortie, 'rush.mp4')} (${etapes.at(-1).fin} s)\nEnsuite : npm run montage -- ${id} --langue ${locale} --voix`);
