import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adapterAuCompte, APPLICATIONS, COMPTES } from '../lib/compte.mjs';
import { applicationDe, jugerCadre, jugerLangue, LANGUE_COMPTE, LANGUES_APPLICATIONS, LangueIncorrecte, normaliserLang, observerLangue, resumerLangue, verifierLangue } from '../lib/langue.mjs';

const aucun = { fr: [], en: [] };

test('normaliserLang : « fr-FR » → « fr », vide → null', () => {
	assert.equal(normaliserLang('fr-FR'), 'fr');
	assert.equal(normaliserLang('EN_us'), 'en');
	assert.equal(normaliserLang('de'), 'de');
	assert.equal(normaliserLang(''), null);
	assert.equal(normaliserLang(undefined), null);
});

test('jugerCadre : un témoin d’une seule langue l’emporte sur l’attribut lang', () => {
	const j = jugerCadre({ lang: 'fr', temoins: { fr: [], en: ['button « Compose »'] } });
	assert.equal(j.langue, 'en');
	assert.equal(j.parTemoin, true);
	assert.deepEqual(j.indices, ['témoin button « Compose »', 'attribut lang « fr »']);
});

test('jugerCadre : sans témoin, l’attribut lang s’il suit la langue affichée', () => {
	assert.equal(jugerCadre({ lang: 'en-US', temoins: aucun }).langue, 'en');
	// Cadre dont l'attribut lang ne dit rien de la langue affichée (Docs, Grist) : pas de verdict.
	assert.equal(jugerCadre({ lang: 'en', langFiable: false, temoins: aucun }).langue, null);
	assert.deepEqual(jugerCadre({ lang: '', temoins: aucun }), { langue: null, indices: ['aucun indice'], parTemoin: false });
});

test('jugerCadre : témoins des deux langues (une donnée de démo traduite à l’écran), l’attribut lang tranche', () => {
	const deux = { fr: ['texte « Démo Academy »'], en: ['texte « Academy demo »'] };
	assert.equal(jugerCadre({ lang: 'fr', temoins: deux }).langue, 'fr');
	assert.deepEqual(jugerCadre({ lang: '', temoins: deux }), { langue: null, indices: ['témoins des deux langues'], parTemoin: false });
});

test('jugerLangue : ok, écart (avec la langue propre de l’application) ou non vérifiable', () => {
	const shell = { application: 'Twake Visio (coquille)', lang: 'fr', temoins: aucun };
	const meet = { application: 'Twake Visio', propre: 'réunion › Paramètres', lang: 'en', temoins: aucun };
	assert.equal(jugerLangue([shell], 'fr').ok, true);
	const ecart = jugerLangue([shell, meet], 'fr');
	assert.equal(ecart.ok, false);
	assert.deepEqual(ecart.ecarts.map((c) => [c.application, c.langue, c.propre]), [['Twake Visio', 'en', 'réunion › Paramètres']]);
	assert.equal(jugerLangue([{ application: 'BigBlueButton', lang: '', langFiable: false, temoins: aucun }], 'fr').ok, null);
	assert.equal(jugerLangue([], 'en').ok, null);
	assert.match(resumerLangue(jugerLangue([shell], 'fr')), /^Twake Visio \(coquille\) : français \(attribut lang « fr »\)$/);
	assert.match(new LangueIncorrecte(ecart, { moment: 'avant 01-outils.png' }).message, /prise en français, avant 01-outils\.png, mais Twake Visio affiche anglais \(attribut lang « en »\) — langue propre à l'application, à régler à la main : réunion › Paramètres\. Prise arrêtée\./);
});

test('chaque application Twake ouverte par le studio est reconnue, sur l’instance de chaque compte', () => {
	for (const compte of Object.values(COMPTES))
		for (const app of adapterAuCompte(APPLICATIONS, compte)) {
			const reconnue = applicationDe(new URL(app.url).host);
			assert.ok(reconnue, `${app.nom} (${compte.nom}) : ${new URL(app.url).host} sans indices de langue`);
		}
	// Le cadre DataProxy (caché) et une adresse inconnue ne sont pas jugés ; une instance qui ne fait que ressembler non plus.
	for (const hote of ['twakeacademy-dataproxy.twake.linagora.com', 'exemple.test', '', 'x.mail-ng.linagora.com', 'mmaudet-drive.twake.linagora.com.exemple.test']) assert.equal(applicationDe(hote), null, hote);
	assert.equal(applicationDe('meet.linagora.com').nom, 'Twake Visio');
	assert.equal(applicationDe('twakeacademy-visio.twake.linagora.com').nom, 'Twake Visio (coquille)');
});

test('témoins de langue : des libellés différents en français et en anglais, des cibles valides', () => {
	for (const app of LANGUES_APPLICATIONS) {
		assert.ok(app.lang || app.temoins.length, `${app.nom} : ni attribut lang ni témoin`);
		for (const t of app.temoins) {
			assert.ok(t.fr || t.en, `${app.nom} : témoin vide`);
			if (t.fr && t.en) assert.notEqual(JSON.stringify(t.fr), JSON.stringify(t.en), `${app.nom} : témoin identique dans les deux langues`);
		}
	}
});

test('adaptation au compte : réglage de la langue, cibles CSS et contrôles menés vers l’instance du compte de démo', () => {
	const demo = adapterAuCompte(LANGUE_COMPTE, COMPTES.demo);
	assert.equal(demo.url, `https://${COMPTES.demo.instance}-settings.twake.linagora.com/#/profile`);
	assert.deepEqual(demo.libelles, LANGUE_COMPTE.libelles);
	assert.ok(applicationDe(new URL(demo.url).host), 'les paramètres du compte de démo ont leurs indices de langue');
	const dossier = COMPTES.michel.donnees['drive-fr'];
	const scenario = {
		etapes: [{ action: 'cliquer', cible: { css: `a[href*="${dossier}"]`, dans: { css: 'a[href^="https://mmaudet-drive.twake.linagora.com/"]' }, index: 0 } }],
		changements: [{ nom: 'dossier', controle: [{ action: 'aller', url: `https://mmaudet-drive.twake.linagora.com/#/folder/${dossier}` }, { action: 'verifier', absent: true, cible: { css: `[data-id="${dossier}"]` } }] }],
		langue_temoins: [{ fr: { css: '[aria-label="Créer"]' }, en: { css: '[aria-label="Create"]' } }],
	};
	const adapte = adapterAuCompte(scenario, COMPTES.demo);
	const id = COMPTES.demo.donnees['drive-fr'];
	assert.equal(adapte.etapes[0].cible.css, `a[href*="${id}"]`);
	assert.equal(adapte.etapes[0].cible.dans.css, `a[href^="https://${COMPTES.demo.instance}-drive.twake.linagora.com/"]`);
	assert.equal(adapte.etapes[0].cible.index, 0);
	assert.equal(adapte.changements[0].controle[0].url, `https://${COMPTES.demo.instance}-drive.twake.linagora.com/#/folder/${id}`);
	assert.equal(adapte.changements[0].controle[1].cible.css, `[data-id="${id}"]`);
	assert.deepEqual(adapte.langue_temoins, scenario.langue_temoins);
	assert.deepEqual(adapterAuCompte(adapte, COMPTES.michel), scenario);
});

// Page factice : des cadres, chacun avec une adresse, un attribut lang et des éléments visibles (par rôle et nom).
function pageFactice(etats) {
	let n = 0;
	const cadre = (c) => {
		const loc = (visible) => ({ filter: () => loc(visible), first: () => loc(visible), isVisible: async () => visible });
		return {
			url: () => c.url,
			evaluate: async () => c.lang(),
			getByRole: (role, { name }) => loc(c.visibles().includes(`${role}:${name}`)),
			getByText: (t) => loc(c.visibles().includes(`texte:${t}`)),
			locator: (css) => loc(c.visibles().includes(`css:${css}`)),
		};
	};
	return { frames: () => etats(n++).map(cadre) };
}

test('observerLangue relève l’attribut lang et les témoins de chaque cadre reconnu, pas ceux d’un cadre inconnu', async () => {
	const page = pageFactice(() => [
		{ url: 'https://mail-ng.linagora.com/mailbox/1', lang: () => 'en', visibles: () => ['button:Compose'] },
		{ url: 'https://twakeacademy-dataproxy.twake.linagora.com/', lang: () => 'fr', visibles: () => [] },
	]);
	const cadres = await observerLangue(page);
	assert.equal(cadres.length, 1);
	assert.deepEqual([cadres[0].application, cadres[0].lang, cadres[0].temoins.en], ['Twake Mail', 'en', ['button « Compose »']]);
	assert.equal(jugerLangue(cadres, 'fr').ok, false);
	// Témoins du scénario (langue_temoins) : cherchés aussi dans un cadre inconnu.
	const avec = await observerLangue(pageFactice(() => [{ url: 'https://exemple.test/', lang: () => '', visibles: () => ['css:.fr'] }]), { temoins: [{ fr: { css: '.fr' }, en: { css: '.en' } }] });
	assert.equal(jugerLangue(avec, 'fr').ok, true);
});

test('verifierLangue : un verdict tenu sur deux relevés, LangueIncorrecte sinon, null sans indice', async () => {
	// Page qui se charge : attribut lang provisoire « en », puis « fr » une fois l'interface prête.
	const langs = ['en', 'fr', 'fr'];
	const chargement = pageFactice((i) => [{ url: 'https://mail-ng.linagora.com/', lang: () => langs[Math.min(i, 2)], visibles: () => [] }]);
	assert.equal((await verifierLangue(chargement, { voulue: 'fr', attente: 2000, pause: 5 })).ok, true);
	const anglais = pageFactice(() => [{ url: 'https://mail-ng.linagora.com/', lang: () => 'en', visibles: () => ['button:Compose'] }]);
	await assert.rejects(verifierLangue(anglais, { voulue: 'fr', attente: 2000, pause: 5, moment: 'avant 01-parametres.png' }), (e) => e instanceof LangueIncorrecte && /avant 01-parametres\.png, mais Twake Mail affiche anglais/.test(e.message));
	const muet = pageFactice(() => [{ url: 'https://bbb.linagora.com/rooms', lang: () => '', visibles: () => [] }]);
	assert.equal((await verifierLangue(muet, { voulue: 'fr', attente: 30, pause: 5 })).ok, null);
});

test('BigBlueButton : les libellés de Greenlight et de la réunion disent la langue, en français comme en anglais', async () => {
	const bbb = (visibles, url = 'https://bbb.linagora.com/rooms') => pageFactice(() => [{ url, lang: () => '', visibles: () => visibles }]);
	assert.equal((await verifierLangue(bbb(['tab:Salles', 'tab:Enregistrements', 'button:+ Nouvelle salle']), { voulue: 'fr', attente: 2000, pause: 5 })).ok, true);
	await assert.rejects(verifierLangue(bbb(['tab:Rooms', 'button:+ New Room']), { voulue: 'fr', attente: 2000, pause: 5 }), (e) => e instanceof LangueIncorrecte && /BigBlueButton affiche anglais .*profil Greenlight › Langue/.test(e.message));
	// Page d'une salle, puis réunion (client HTML5, même hôte).
	assert.equal((await verifierLangue(bbb(['button:Commencer la réunion'], 'https://bbb.linagora.com/rooms/abc-def-ghi'), { voulue: 'fr', attente: 2000, pause: 5 })).ok, true);
	assert.equal((await verifierLangue(bbb(['button:Manage users', 'button:Send message'], 'https://bbb.linagora.com/html5client/'), { voulue: 'en', attente: 2000, pause: 5 })).ok, true);
	await assert.rejects(verifierLangue(bbb(['button:Gérer les utilisateurs'], 'https://bbb.linagora.com/html5client/'), { voulue: 'en', attente: 2000, pause: 5 }), LangueIncorrecte);
});

test('verifierLangue avant le premier geste : un témoin qui s’affiche l’emporte sur un attribut lang provisoire', async () => {
	// Interface pas encore rendue : attribut lang « fr » (provisoire), puis le bouton « Compose » apparaît.
	const anglaisTardif = pageFactice((i) => [{ url: 'https://mail-ng.linagora.com/', lang: () => 'fr', visibles: () => (i >= 4 ? ['button:Compose'] : []) }]);
	await assert.rejects(verifierLangue(anglaisTardif, { voulue: 'fr', attente: 2000, attenteTemoin: 1000, pause: 5 }), LangueIncorrecte);
	// Sans attente de témoin (pendant la prise), deux relevés concordants suffisent.
	const lang = pageFactice(() => [{ url: 'https://mail-ng.linagora.com/', lang: () => 'fr', visibles: () => [] }]);
	assert.equal((await verifierLangue(lang, { voulue: 'fr', attente: 2000, pause: 5 })).ok, true);
	// Passé le délai du témoin, l'attribut lang suffit.
	assert.equal((await verifierLangue(lang, { voulue: 'fr', attente: 2000, attenteTemoin: 30, pause: 5 })).ok, true);
});
