// studio/bin/voix.mjs
// npm run voix -- cloner <echantillon.wav> --langue fr --nom "Michel Maudet"
// npm run voix -- definir --langue en --voix <uid>
// npm run voix -- essai --langue fr --texte "Bonjour"
// npm run voix -- generer mail/message-absence --langue fr
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ensureSecretsDir, GRADIUM_KEY_FILE, outDir, OUT_DIR, VOICES_FILE } from '../lib/config.mjs';
import { createVoice, tts } from '../lib/gradium.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';
import { synthesizeSteps } from '../lib/voice.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, nom: { type: 'string' }, voix: { type: 'string' }, texte: { type: 'string' } } });
const [commande, arg] = positionals;
await ensureSecretsDir();
if (!existsSync(GRADIUM_KEY_FILE)) throw new Error(`Clé Gradium absente : ${GRADIUM_KEY_FILE} (à créer par Michel, droits 600).`);
const apiKey = (await readFile(GRADIUM_KEY_FILE, 'utf8')).trim();
const voices = existsSync(VOICES_FILE) ? JSON.parse(await readFile(VOICES_FILE, 'utf8')) : {};
const enregistrer = () => writeFile(VOICES_FILE, JSON.stringify(voices, null, '\t'), { mode: 0o600 });
const voixDe = (langue) => voices[langue] ?? (() => { throw new Error(`Aucune voix pour « ${langue} » : npm run voix -- cloner … ou definir …`); })();

switch (commande) {
	case 'cloner':
		voices[values.langue] = await createVoice({ apiKey, file: arg, name: values.nom ?? 'Twake Academy', language: values.langue });
		await enregistrer();
		console.log(`Voix ${values.langue} créée et enregistrée.`);
		break;
	case 'definir':
		voices[values.langue] = values.voix;
		await enregistrer();
		console.log(`Voix ${values.langue} définie.`);
		break;
	case 'essai': {
		const fichier = join(OUT_DIR, `essai-voix-${values.langue}.wav`);
		await writeFile(fichier, await tts({ apiKey, voiceId: voixDe(values.langue), text: values.texte }));
		console.log(fichier);
		break;
	}
	case 'generer': {
		const scenario = localiser(await loadScenario(arg), values.langue);
		const dir = outDir(arg, values.langue);
		const resultat = await synthesizeSteps({ steps: scenario.etapes, voiceId: voixDe(values.langue), apiKey, dir: join(dir, 'voix') });
		await writeFile(join(dir, 'voix.json'), JSON.stringify(resultat, null, '\t'));
		console.log(Object.entries(resultat).map(([id, v]) => `  ${id} : ${v.duree} s`).join('\n'));
		break;
	}
	default:
		console.error('Commandes : cloner, definir, essai, generer');
		process.exit(1);
}
