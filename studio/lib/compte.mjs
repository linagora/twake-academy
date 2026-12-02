// Comptes Twake pilotés par le studio : le compte de démo de Twake Academy (par défaut) et celui de Michel.
// STUDIO_COMPTE=demo|michel choisit le profil Chromium, la session SSO, l'écran virtuel, le port VNC et l'instance.
// Les scénarios et aperçus sont écrits une seule fois : leurs adresses d'instance (mmaudet-drive.twake.linagora.com)
// et les identifiants de leurs données de démo (dossier du Drive, agenda, salon…) sont réécrits pour le compte choisi
// (adapterAuCompte). Les applications communes (mail-ng, calendar-ng, chat-ng, space…) gardent leur adresse.

// Identifiants des données de démo, par nom de jeu et par langue (studio/donnees/*). Une donnée absente d'un compte
// n'est pas réécrite. Les salons Matrix sont notés sans « :linagora.com » : l'adresse l'écrit « %3A ».
const DONNEES_MICHEL = {
	'agenda-fr': '324d7013-e6fa-4c1d-b8b8-dcfcb141522f',
	'agenda-en': '6583341f-e4d5-4fa9-be7f-660158f14fd0',
	'chat-fr': '!HKymuVvyRIPNYseidb',
	'chat-en': '!sLCpsGIzOAyOmWXMcK',
	'docs-fr': '55d719f7-b1ff-4e1d-82be-5b5e21a45d25',
	'docs-en': '7b319bd8-b88c-4002-a6c0-30ce0575bc5d',
	'drive-fr': 'd69acb49007102bd8f08d998aa89e4e6',
	'drive-en': 'd69acb49007102bd8f08d998aa89f7ad',
	'drive-compte-rendu-fr': '01a1fdb5-bc27-7810-8a77-19dd008cb966',
	'drive-compte-rendu-en': '01a1fdb5-ec30-7635-8a9e-ae44199ef45e',
	'drive-tableur-fr': '01a1fdb5-cf3e-7635-9b23-654712271f84',
	'drive-tableur-en': '01a1fdb5-f209-7635-aff7-4f432a5548c1',
	'drive-presentation-fr': '01a1fdb5-dd25-7635-8949-5e2f3bef7edb',
	'drive-presentation-en': '01a1fdb5-fef5-7810-93db-95bd9a4630a4',
	'drive-charte-fr': '01a1fdb5-e253-7401-ad19-2a57205ae7bc',
	'drive-charte-en': '01a1fdb6-02c0-7635-af26-a1e1a83cebb3',
	'drive-horizon-fr': 'eb52dae84e1a2ef6d7c310a20ea57cb6',
	'drive-horizon-en': '390f665f0d9a32efbc6029472fd1343c',
	'grist-fr': '46rQzwsfmB9Y6fvgDL5KhM',
	'grist-en': 'ofFxCnqUXNz2Gh5MkhczFY',
	'mail-fr': '60baaad0-e0b3-11f1-847b-dd7664cd431d',
	'mail-en': 'd57a6000-e0b7-11f1-847b-dd7664cd431d',
	'notes-fr': '01a22115-5ac3-7ee0-b6d8-d1bd6cd829c1',
	'notes-en': '01a2211b-b8fd-7ee0-af06-45c4f89247e4',
	'space-fr': '479efd41-1a0f-4328-b7e6-fefcb3ad00ab',
	'space-en': 'dcdc3ad5-882e-4f2a-833e-3326a9fbe52c',
};

// Créées le 2026-11-28 (studio/donnees/*, sections « Compte de démo »). Pas d'espace Space : l'API de Space refuse
// ce compte (403).
const DONNEES_DEMO = {
	'agenda-fr': '43b4cbbe-efaa-4f14-a1fc-1162e276170f',
	'agenda-en': 'e8bc6b3b-3537-4788-abba-7473a2f59fac',
	'chat-fr': '!wJiyHlMVKvbUNbsxWK',
	'chat-en': '!QZwXZniWqHgOEAscfg',
	'docs-fr': '225444d4-fb48-4535-b251-b95936cde309',
	'docs-en': '0597d41d-4be6-4c0e-bb2a-5dac8338d677',
	'drive-fr': 'd1ff4c8938af5391886d6d4cfa4122ff',
	'drive-en': 'd1ff4c8938af5391886d6d4cfa412ada',
	'drive-compte-rendu-fr': '01a22183-9b72-7a50-9b60-06aeb7654ff0',
	'drive-compte-rendu-en': '01a22183-a698-7ee0-a25a-a730162cab2a',
	'drive-tableur-fr': '01a22183-98d7-7a50-9509-1a4dbf357493',
	'drive-tableur-en': '01a22183-a1aa-7d71-ab6b-918329d35155',
	'drive-presentation-fr': '01a22183-9dc6-7d71-9628-43f5c9bf7e56',
	'drive-presentation-en': '01a22183-a408-7d71-8532-08a8383766b7',
	'drive-charte-fr': '01a22183-9a44-7ee0-a0cd-0d0a1ef575db',
	'drive-charte-en': '01a22183-a2ab-7a50-b81c-e9ee4f88f1ce',
	'drive-horizon-fr': '1d02ff9571f7dec9d6480f6f9868e8ba',
	'drive-horizon-en': 'e5ee93bc4483b946fd2665c37122f58f',
	'grist-fr': 'dSjfxhAUbf9rQALJYbbD69',
	'grist-en': 'khL7vbKM9gBKdJHNPLu88Z',
	'mail-fr': '7b185de0-eb0e-11f1-a70a-f5e8fa8dded7',
	'mail-en': '88642510-eb0e-11f1-a70a-f5e8fa8dded7',
	'notes-fr': '01a22187-d2ad-7a50-a8d2-cb2fa89dffe7',
	'notes-en': '01a22188-ebf0-7a50-bb12-4145665c1f2f',
};

/**
 * Applications Twake, adresses écrites pour l'instance de Michel (réécrites par adapterAuCompte). Le login du compte de
 * démo les ouvre toutes une fois et dit lesquelles s'ouvrent. connexion : bouton de connexion propre à l'application
 * (rôle, nom en expression régulière, cherché aussi dans les cadres), cliqué par le login s'il est affiché.
 */
export const APPLICATIONS = [
	{ nom: 'Mail', url: 'https://mail-ng.linagora.com/' },
	{ nom: 'Drive', url: 'https://mmaudet-drive.twake.linagora.com/' },
	{ nom: 'Agenda', url: 'https://calendar-ng.linagora.com/calendar' },
	{ nom: 'Contacts', url: 'https://contacts.linagora.com/' },
	{ nom: 'Space', url: 'https://space.linagora.com/' },
	{ nom: 'Chat', url: 'https://chat-ng.linagora.com/' },
	{ nom: 'Visio', url: 'https://mmaudet-visio.twake.linagora.com/' },
	{ nom: 'Assistant IA', url: 'https://mmaudet-assistant.twake.linagora.com/' },
	{ nom: 'Docs', url: 'https://mmaudet-docs.twake.linagora.com/', connexion: { role: 'button', nom: 'Commencer à écrire|Start [Ww]riting' }, consentement: /\bdocs\b/i },
	{ nom: 'Grist', url: 'https://mmaudet-grist.twake.linagora.com/', connexion: { role: 'link', nom: '^(Se connecter|Sign in)$' }, consentement: /\bgrist\b/i },
	{ nom: 'BigBlueButton', url: 'https://bbb.linagora.com/rooms', connexion: { role: 'button', nom: "^(S'identifier|Sign in)$" }, consentement: /\b(bbb|bigbluebutton)\b/i },
	{ nom: 'Notes', url: 'https://mmaudet-notes.twake.linagora.com/' },
	{ nom: 'Paramètres', url: 'https://mmaudet-settings.twake.linagora.com/#/profile' },
];

export const COMPTES = {
	michel: {
		nom: 'michel',
		instance: 'mmaudet',
		profil: 'chromium-profile',
		session: 'session-cookies.json',
		ecran: ':99',
		vnc: 5901,
		verrou: 'twake-academy-studio.lock',
		donnees: DONNEES_MICHEL,
	},
	demo: {
		nom: 'demo',
		instance: 'twakeacademy',
		profil: 'chromium-profile-demo',
		session: 'session-cookies-demo.json',
		ecran: ':98',
		vnc: 5903,
		verrou: 'twake-academy-studio-demo.lock',
		// Reconnexion automatique au SSO (compte sans second facteur) : { identifiant, mot_de_passe }, fichier 600.
		identifiants: 'compte-demo.json',
		donnees: DONNEES_DEMO,
	},
};

/**
 * Compte choisi par STUDIO_COMPTE : le compte de démo par défaut, celui de Michel seulement sur demande
 * (STUDIO_COMPTE=michel). Une valeur inconnue arrête tout : jamais le compte de Michel par erreur.
 */
export function compteChoisi(valeur) {
	const nom = valeur === undefined || valeur === '' ? 'demo' : valeur;
	if (!Object.hasOwn(COMPTES, nom)) throw new Error(`STUDIO_COMPTE=${nom} : « michel » ou « demo » attendu.`);
	return COMPTES[nom];
}

const echapper = (texte) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Remplacements [motif, valeur] qui mènent les adresses et identifiants des autres comptes vers `compte`. */
export function remplacements(compte, comptes = COMPTES) {
	const liste = [];
	for (const autre of Object.values(comptes)) {
		if (autre === compte) continue;
		// mmaudet-drive.twake.linagora.com → <instance>-drive.twake.linagora.com (et l'hôte nu de l'instance).
		const hote = new RegExp(`(?<![a-z0-9-])${echapper(autre.instance)}(-[a-z0-9]+)?\\.twake\\.linagora\\.com`, 'g');
		liste.push([hote, `${compte.instance}$1.twake.linagora.com`]);
		for (const [cle, id] of Object.entries(autre.donnees ?? {})) if (compte.donnees?.[cle]) liste.push([id, compte.donnees[cle]]);
	}
	return liste;
}

/** Réécrit récursivement chaque texte d'un scénario ou d'un aperçu pour `compte` (adresses d'instance, identifiants). */
export function adapterAuCompte(valeur, compte, comptes = COMPTES) {
	const liste = remplacements(compte, comptes);
	const adapter = (v) => {
		if (typeof v === 'string') return liste.reduce((t, [motif, vers]) => t.replaceAll(motif, vers), v);
		if (v instanceof RegExp) return v;
		if (Array.isArray(v)) return v.map(adapter);
		if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, adapter(x)]));
		return v;
	};
	return adapter(valeur);
}
