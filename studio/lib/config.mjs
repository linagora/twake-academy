// Chemins et réglages du studio. Les secrets vivent hors du dépôt, dans SECRETS_DIR (700).
import { chmod, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compteChoisi } from './compte.mjs';

/** Compte Twake piloté (STUDIO_COMPTE=michel|demo, michel par défaut) : profil, session, écran et instance. */
export const COMPTE = compteChoisi(process.env.STUDIO_COMPTE);
export const SECRETS_DIR = process.env.STUDIO_SECRETS_DIR ?? join(homedir(), '.config', 'twake-academy-studio');
export const PROFILE_DIR = join(SECRETS_DIR, COMPTE.profil);
export const VNC_PASSWORD_FILE = join(SECRETS_DIR, 'vnc.password');
export const GRADIUM_KEY_FILE = join(SECRETS_DIR, 'gradium-api-key');
export const VOICES_FILE = join(SECRETS_DIR, 'voices.json');
/** Cookies de session (SSO LemonLDAP) : Chromium les efface à la fermeture, le studio les garde ici. */
export const SESSION_FILE = join(SECRETS_DIR, COMPTE.session);
/** Identifiants du compte de démo (reconnexion automatique au SSO) ; null pour le compte de Michel (VNC). */
export const IDENTIFIANTS_FILE = COMPTE.identifiants ? join(SECRETS_DIR, COMPTE.identifiants) : null;
/** Verrou que prend toute commande qui pilote ce compte (flock), un par compte : les deux tournent en même temps. */
export const VERROU = join(homedir(), '.cache', COMPTE.verrou);

export const STUDIO_DIR = fileURLToPath(new URL('..', import.meta.url));
export const OUT_DIR = join(STUDIO_DIR, 'out');
export const SCENARIOS_DIR = process.env.STUDIO_SCENARIOS_DIR ?? join(STUDIO_DIR, 'scenarios');
export const SITE_DOCS = join(STUDIO_DIR, '..', 'src', 'content', 'docs');

export const DISPLAY = process.env.STUDIO_DISPLAY ?? COMPTE.ecran;
export const SCREEN = { width: 1920, height: 1080 };
export const FPS = 30;
export const VNC_PORT = Number(process.env.STUDIO_VNC_PORT ?? COMPTE.vnc);

export async function ensureSecretsDir() {
	await mkdir(SECRETS_DIR, { recursive: true, mode: 0o700 });
	await chmod(SECRETS_DIR, 0o700);
}

/** Dossier de sortie d'un scénario dans une langue : out/mail/message-absence/fr. */
export const outDir = (scenarioId, locale) => join(OUT_DIR, ...scenarioId.split('/'), locale);

/** Nom des livrables (vidéo, sous-titres, miniature), reconnaissable hors de son dossier : twake-mail-message-absence-fr. */
export const nomLivrable = (scenarioId, locale) => `twake-${scenarioId.split('/').join('-')}-${locale}`;

/** Dossier des captures d'une page : /fr/modules/mail/message-absence/ → src/content/docs/fr/modules/mail/message-absence. */
export const captureDir = (pageUrl) => join(SITE_DOCS, ...pageUrl.split('/').filter(Boolean));
