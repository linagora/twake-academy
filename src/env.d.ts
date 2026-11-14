// Déclare à Starlight les chaînes d'interface propres au site (clés kb.* de src/content/i18n/fr.json).
declare namespace StarlightApp {
	type KbStrings = Record<keyof typeof import('./content/i18n/fr.json'), string>;
	interface I18n extends KbStrings {}
}
