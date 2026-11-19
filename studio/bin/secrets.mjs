// studio/bin/secrets.mjs
// npm run secrets   (récupère la clé Gradium et les voix dans OpenBao, les range dans SECRETS_DIR)
// Jeton OpenBao : variable BAO_TOKEN, sinon ~/.vault-token (écrit par « bao login -method=oidc »).
// Rien n'est affiché : seuls les noms des fichiers écrits.
import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ensureSecretsDir, GRADIUM_KEY_FILE, VOICES_FILE } from '../lib/config.mjs';

const ADDR = process.env.BAO_ADDR ?? 'https://obao.linagora.com';
const NAMESPACE = process.env.BAO_NAMESPACE ?? 'twakeacademy/demos';
const CHEMIN = 'secret/data/twake-academy/studio';

const jeton = process.env.BAO_TOKEN ?? (await readFile(join(homedir(), '.vault-token'), 'utf8').catch(() => '')).trim();
if (!jeton) {
	console.error('Jeton OpenBao absent : se connecter (bao login -method=oidc) ou définir BAO_TOKEN (voir studio/README.md).');
	process.exit(1);
}
const r = await fetch(`${ADDR}/v1/${CHEMIN}`, { headers: { 'X-Vault-Token': jeton, 'X-Vault-Namespace': NAMESPACE } });
if (!r.ok) {
	console.error(`OpenBao a refusé la lecture de ${CHEMIN} (HTTP ${r.status}) : jeton expiré, ou accès au namespace ${NAMESPACE} à demander.`);
	process.exit(1);
}
const { data } = (await r.json()).data;
const voix = JSON.parse(data.voices);
if (!data['gradium-api-key'] || !voix.fr || !voix.en) throw new Error(`${CHEMIN} incomplet : gradium-api-key et voices (fr, en) attendus`);

await ensureSecretsDir();
await writeFile(GRADIUM_KEY_FILE, data['gradium-api-key'], { mode: 0o600 });
await writeFile(VOICES_FILE, JSON.stringify(voix, null, '\t') + '\n', { mode: 0o600 });
console.log(`Écrits : ${GRADIUM_KEY_FILE}, ${VOICES_FILE}`);
