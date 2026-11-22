// studio/bin/animation.mjs
// npm run animation -- mcp/premiers-pas --langue fr [--brouillon]
// Rend la scène animée du scénario en rush.mp4 et écrit ses repères, à la place d'un tournage ; puis npm run montage.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { buildAnimation, chronologieAnimation } from '../lib/animation.mjs';
import { outDir, SCREEN, STUDIO_DIR } from '../lib/config.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';

const run = promisify(execFile);
const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, brouillon: { type: 'boolean', default: false } } });
const [id] = positionals;
const locale = values.langue;
const scenario = localiser(await loadScenario(id), locale);
if (!scenario.animation) throw new Error(`${id} : pas une animation (npm run tournage ou npm run enregistrement)`);
const sortie = outDir(id, locale);
const modele = join(STUDIO_DIR, 'animations', ...scenario.animation.split('/'));
const projet = join(sortie, 'anim');
// Sans voix générée (npm run voix -- generer), chaque étape dure sa durée : utile pour régler la scène.
const fichierVoix = join(sortie, 'voix.json');
const voix = existsSync(fichierVoix) ? JSON.parse(await readFile(fichierVoix, 'utf8')) : {};
if (!Object.keys(voix).length) console.log('Pas de voix générée : durées du scénario.');
const etapes = chronologieAnimation({ etapes: scenario.etapes, voix });

await rm(projet, { recursive: true, force: true });
await mkdir(join(projet, 'assets'), { recursive: true });
await cp(join(STUDIO_DIR, 'compositions', 'assets'), join(projet, 'assets'), { recursive: true });
await copyFile(join(STUDIO_DIR, 'node_modules', 'gsap', 'dist', 'gsap.min.js'), join(projet, 'assets', 'gsap.min.js'));
if (existsSync(join(modele, 'assets'))) await cp(join(modele, 'assets'), join(projet, 'assets'), { recursive: true });
await writeFile(join(projet, 'index.html'), buildAnimation({ modele: await readFile(join(modele, 'index.html'), 'utf8'), locale, etapes }));

const hf = (...args) => run('npx', ['--prefix', STUDIO_DIR, 'hyperframes', ...args], { cwd: projet, maxBuffer: 64 * 1024 * 1024 });
await hf('lint');
await hf('render', '--quality', values.brouillon ? 'draft' : 'high', '--output', join(sortie, 'rush.mp4'));
await writeFile(join(sortie, 'reperes.json'), JSON.stringify({ scenario: id, locale, ecran: SCREEN, etapes }, null, '\t'));
console.log(`Rush : ${join(sortie, 'rush.mp4')} (${etapes.at(-1).fin} s)\nEnsuite : npm run montage -- ${id} --langue ${locale} --voix`);
