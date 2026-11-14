// studio/bin/montage.mjs
// npm run montage -- mail/message-absence --langue fr [--voix] [--brouillon]
import { execFile } from 'node:child_process';
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { outDir, SCREEN, STUDIO_DIR } from '../lib/config.mjs';
import { buildComposition } from '../lib/composition.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';
import { buildTimeline, toVtt } from '../lib/timeline.mjs';

const run = promisify(execFile);
const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, voix: { type: 'boolean', default: false }, brouillon: { type: 'boolean', default: false } } });
const [id] = positionals;
const locale = values.langue;
const scenario = localiser(await loadScenario(id), locale);
const sortie = outDir(id, locale);
const projet = join(sortie, 'hf');

// Module : nom et couleur lus dans src/data/modules.ts (source unique du site).
const moduleKey = id.split('/')[0];
const modules = await readFile(join(STUDIO_DIR, '..', 'src', 'data', 'modules.ts'), 'utf8');
const bloc = modules.slice(modules.indexOf(`key: '${moduleKey}'`));
const couleur = /color:\s*'([^']+)'/.exec(bloc)?.[1];
const produit = /product:\s*\{\s*fr:\s*'([^']+)',\s*en:\s*'([^']+)'/.exec(bloc);
const nom = produit?.[locale === 'en' ? 2 : 1];
if (!couleur || !nom) throw new Error(`Module « ${moduleKey} » introuvable dans src/data/modules.ts (couleur ou nom).`);

const reperes = JSON.parse(await readFile(join(sortie, 'reperes.json'), 'utf8'));
const voix = values.voix ? JSON.parse(await readFile(join(sortie, 'voix.json'), 'utf8')) : {};
const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(sortie, 'rush.mp4')]);
const timeline = buildTimeline({ reperes, dureeRush: Number(stdout.trim()), voix, intro: 5 });

await rm(projet, { recursive: true, force: true });
await mkdir(join(projet, 'assets'), { recursive: true });
await cp(join(STUDIO_DIR, 'compositions', 'assets'), join(projet, 'assets'), { recursive: true });
await copyFile(join(STUDIO_DIR, 'node_modules', 'gsap', 'dist', 'gsap.min.js'), join(projet, 'assets', 'gsap.min.js'));
await copyFile(join(sortie, 'rush.mp4'), join(projet, 'assets', 'rush.mp4'));
for (const v of Object.values(voix)) await copyFile(join(sortie, 'voix', v.fichier), join(projet, 'assets', v.fichier));
// Aperçu animé de l'ouverture : l'écran du film à la fin de l'étape désignée par le scénario (écran de la fonctionnalité).
const etapeApercu = reperes.etapes.find((e) => e.id === scenario.apercu);
if (etapeApercu) await run('ffmpeg', ['-y', '-v', 'error', '-ss', String(Math.max(0, etapeApercu.fin - 0.2)), '-i', join(sortie, 'rush.mp4'), '-frames:v', '1', join(projet, 'assets', 'apercu.png')]);
const adresse = `Twake Academy · ${scenario.page}`;
await writeFile(join(projet, 'index.html'), buildComposition({ timeline, ecran: SCREEN, titre: scenario.titre, module: { nom, couleur }, adresse, locale, apercu: etapeApercu ? 'apercu.png' : undefined }));
await writeFile(join(sortie, 'sous-titres.vtt'), toVtt(timeline));

const hf = (...args) => run('npx', ['--prefix', STUDIO_DIR, 'hyperframes', ...args], { cwd: projet, maxBuffer: 64 * 1024 * 1024 });
await hf('lint');
await hf('render', '--quality', values.brouillon ? 'draft' : 'high', '--output', join(sortie, 'video.mp4'));
await run('ffmpeg', ['-y', '-v', 'error', '-ss', '3.5', '-i', join(sortie, 'video.mp4'), '-frames:v', '1', join(sortie, 'miniature.png')]);
console.log(`Vidéo : ${join(sortie, 'video.mp4')}\nSous-titres : ${join(sortie, 'sous-titres.vtt')}\nMiniature : ${join(sortie, 'miniature.png')}`);
