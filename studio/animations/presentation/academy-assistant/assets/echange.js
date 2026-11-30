// Échange réel avec un agent IA, recopié tel quel (question, outil de Twake Academy appelé avec ses arguments,
// réponse en Markdown) depuis sa transcription brute, par un script : rien n'est réécrit.
// Le 2026-11-30, Claude Code 2.1.296 (modèle claude-opus-5-5), en mode non interactif, dans un dossier vide, avec le seul
// serveur MCP de Twake Academy :
//   claude -p "<question>" --mcp-config mcp.json --strict-mcp-config --allowedTools mcp__twake-academy \
//     --setting-sources local --disable-slash-commands --no-session-persistence --output-format stream-json --verbose
//   mcp.json : {"mcpServers": {"twake-academy": {"type": "http", "url": "https://twake-academy.twake.app/mcp"}}}
// Avant l'outil, Claude Code a chargé la définition des outils du serveur (ToolSearch, mécanisme interne, non montré).
window.ECHANGE = {
	"fr": {
		"question": "Twake.ai a-t-il des applications mobiles ?",
		"outil": {
			"serveur": "twake-academy",
			"nom": "rechercher",
			"arguments": {
				"question": "Twake.ai a-t-il des applications mobiles ?",
				"langue": "fr"
			}
		},
		"reponse": "Oui. Twake.ai a des applications natives pour **iOS et Android**, sur l'App Store et sur Google Play :\n\n- **Twake Mail** : une messagerie rapide et sécurisée, synchronisée en temps réel grâce au protocole JMAP.\n- **Twake Chat** : une messagerie instantanée sécurisée, qui repose sur le protocole Matrix.\n- **Twake Drive** : vos dossiers et documents sur votre téléphone, avec des partages sécurisés, synchronisés et administrés de façon centralisée.\n- **Twake Sync** (sur Android seulement) : synchronise vos contacts et vos agendas pour que vous les consultiez dans les applications natives du téléphone.\n\nPour installer une application depuis votre ordinateur, scannez avec votre téléphone le QR code de votre plateforme sur la page du module. Si vous êtes déjà sur votre téléphone, touchez le lien sous le QR code.\n\nSources :\n- [Applications mobiles](https://twake-academy.twake.app/fr/modules/applications-mobiles/)\n- [FAQ – Existe-t-il des applications mobiles ?](https://twake-academy.twake.app/fr/faq/#existe-t-il-des-applications-mobiles-)"
	},
	"en": {
		"question": "Does Twake.ai have mobile apps?",
		"outil": {
			"serveur": "twake-academy",
			"nom": "rechercher",
			"arguments": {
				"question": "Does Twake.ai have mobile apps?",
				"langue": "en"
			}
		},
		"reponse": "Yes. Twake.ai has native iOS and Android apps, available on the App Store and Google Play:\n\n- **Twake Mail:** email with real-time sync over JMAP.\n- **Twake Chat:** secure messaging built on the Matrix protocol, with end-to-end encryption.\n- **Twake Drive:** your folders and documents on your phone, with synced, secure sharing.\n- **Twake Sync:** syncs your Twake contacts and calendars into your phone's built-in Contacts and Calendar apps. It's Android only.\n\nThe password manager, **Twake Pass**, also has a mobile app, with end-to-end encryption and a code generator for two-factor login.\n\nTo install an app from your computer, scan the QR code for your platform on the mobile apps page. On your phone, just tap the link under the QR code.\n\nSources:\n- [Mobile apps](https://twake-academy.twake.app/en/modules/applications-mobiles/)\n- [FAQ: Are there mobile apps?](https://twake-academy.twake.app/en/faq/#are-there-mobile-apps)\n- [Authentication and access: Twake Pass](https://twake-academy.twake.app/en/securite/authentification/#passwords-twake-pass)"
	}
};
