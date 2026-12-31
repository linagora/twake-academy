// Déclare à Starlight les chaînes d'interface propres au site (clés kb.* de src/content/i18n/fr.json).
declare namespace StarlightApp {
	type KbStrings = Record<keyof typeof import('./content/i18n/fr.json'), string>;
	interface I18n extends KbStrings {}
}

// Constantes injectées par astro.config.mjs (vite.define).
declare const __KB_BUILD__: string;
declare const __KB_CLIENT__: import('./config/site').ClientConfig | null;
declare const __KB_CUSTOM_HOME__: Record<string, string> | null;
declare module 'virtual:client-home-assets' {
	const assets: Record<string, string>;
	export default assets;
}
declare const __KB_SITE_URLS__: { public: string; interne: string };
declare const __KB_STAFF_EMAIL_DOMAIN__: string;
