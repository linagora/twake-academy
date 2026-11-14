// Déclare à Starlight les chaînes d'interface propres au site (clés kb.* de src/content/i18n/fr.json).
declare namespace StarlightApp {
	type KbStrings = Record<keyof typeof import('./content/i18n/fr.json'), string>;
	interface I18n extends KbStrings {}
}

// Constantes injectées par astro.config.mjs (vite.define).
declare const __KB_BUILD__: 'public' | 'interne';
declare const __KB_SITE_URLS__: { public: string; interne: string };
