// Chemins et réglages du studio. Les secrets vivent hors du dépôt, dans SECRETS_DIR (700).
import { chmod, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SECRETS_DIR = process.env.STUDIO_SECRETS_DIR ?? join(homedir(), '.config', 'twake-academy-studio');
export const PROFILE_DIR = join(SECRETS_DIR, 'chromium-profile');
export const VNC_PASSWORD_FILE = join(SECRETS_DIR, 'vnc.password');
export const GRADIUM_KEY_FILE = join(SECRETS_DIR, 'gradium-api-key');
export const VOICES_FILE = join(SECRETS_DIR, 'voices.json');
/** Cookies de session (SSO LemonLDAP) : Chromium les efface à la fermeture, le studio les garde ici. */
export const SESSION_FILE = join(SECRETS_DIR, 'session-cookies.json');

export const STUDIO_DIR = fileURLToPath(new URL('..', import.meta.url));
export const OUT_DIR = join(STUDIO_DIR, 'out');
export const SCENARIOS_DIR = process.env.STUDIO_SCENARIOS_DIR ?? join(STUDIO_DIR, 'scenarios');
export const SITE_DOCS = join(STUDIO_DIR, '..', 'src', 'content', 'docs');

export const DISPLAY = process.env.STUDIO_DISPLAY ?? ':99';
export const SCREEN = { width: 1920, height: 1080 };
export const FPS = 30;
export const VNC_PORT = Number(process.env.STUDIO_VNC_PORT ?? 5901);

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
