// studio/bin/secrets.mjs
// npm run secrets   (récupère la clé Gradium, les voix et les identifiants du compte de démo dans OpenBao, les range dans SECRETS_DIR)
// Jeton OpenBao : variable BAO_TOKEN, sinon ~/.vault-token (écrit par « bao login -method=oidc »).
// Rien n'est affiché : seuls les noms des fichiers écrits.
import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { COMPTES } from '../lib/compte.mjs';
import { ensureSecretsDir, GRADIUM_KEY_FILE, SECRETS_DIR, VOICES_FILE } from '../lib/config.mjs';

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
// Compte de démo partagé par les contributeurs : sa reconnexion automatique au SSO lit ces identifiants.
const compteDemo = data['compte-demo'] ? JSON.parse(data['compte-demo']) : null;
if (compteDemo && (!compteDemo.identifiant || !compteDemo.mot_de_passe)) throw new Error(`${CHEMIN} : compte-demo attend identifiant et mot_de_passe`);

await ensureSecretsDir();
await writeFile(GRADIUM_KEY_FILE, data['gradium-api-key'], { mode: 0o600 });
await writeFile(VOICES_FILE, JSON.stringify(voix, null, '\t') + '\n', { mode: 0o600 });
const ecrits = [GRADIUM_KEY_FILE, VOICES_FILE];
if (compteDemo) {
	const fichier = join(SECRETS_DIR, COMPTES.demo.identifiants);
	await writeFile(fichier, JSON.stringify(compteDemo, null, '\t') + '\n', { mode: 0o600 });
	ecrits.push(fichier);
}
console.log(`Écrits : ${ecrits.join(', ')}`);
if (!compteDemo) console.log(`Identifiants du compte de démo absents de ${CHEMIN} : à demander au responsable éditorial.`);
