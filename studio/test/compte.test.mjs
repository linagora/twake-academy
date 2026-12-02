import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { adapterAuCompte, APPLICATIONS, COMPTES, compteChoisi } from '../lib/compte.mjs';

const run = promisify(execFile);
const STUDIO = join(import.meta.dirname, '..');

test('compteChoisi : compte de démo par défaut, Michel sur demande, toute autre valeur refusée', () => {
	assert.equal(compteChoisi(undefined), COMPTES.demo);
	assert.equal(compteChoisi(''), COMPTES.demo);
	assert.equal(compteChoisi('demo'), COMPTES.demo);
	assert.equal(compteChoisi('michel'), COMPTES.michel);
	for (const faux of ['démo', 'Demo', 'toString', 'mmaudet']) assert.throws(() => compteChoisi(faux), /michel.*demo/);
});

test('les deux comptes ne partagent ni profil, ni session, ni écran, ni port VNC, ni verrou', () => {
	const { michel, demo } = COMPTES;
	for (const cle of ['profil', 'session', 'ecran', 'vnc', 'verrou', 'instance']) assert.notEqual(michel[cle], demo[cle], cle);
	// Le compte de Michel garde ses réglages d'avant le compte de démo.
	assert.deepEqual([michel.profil, michel.session, michel.ecran, michel.vnc, michel.verrou], ['chromium-profile', 'session-cookies.json', ':99', 5901, 'twake-academy-studio.lock']);
	assert.deepEqual([demo.profil, demo.session, demo.ecran, demo.verrou], ['chromium-profile-demo', 'session-cookies-demo.json', ':98', 'twake-academy-studio-demo.lock']);
	assert.equal(michel.identifiants, undefined, 'le compte de Michel se reconnecte par VNC, jamais par script');
	assert.equal(demo.identifiants, 'compte-demo.json');
});

test('adapterAuCompte mène les adresses de l’instance de Michel vers celle du compte de démo, et retour', () => {
	const apercu = {
		langue_compte: { url: 'https://mmaudet-settings.twake.linagora.com/#/profile' },
		vues: [{ url: { fr: 'https://mmaudet-drive.twake.linagora.com/#/folder/x', en: 'https://mmaudet.twake.linagora.com/' }, pause: 2, gestes: [] }],
		retirer: ['a[href^="https://mmaudet-drive.twake.linagora.com/"]'],
	};
	const demo = adapterAuCompte(apercu, COMPTES.demo);
	assert.equal(demo.langue_compte.url, `https://${COMPTES.demo.instance}-settings.twake.linagora.com/#/profile`);
	assert.equal(demo.vues[0].url.fr, `https://${COMPTES.demo.instance}-drive.twake.linagora.com/#/folder/x`);
	assert.equal(demo.vues[0].url.en, `https://${COMPTES.demo.instance}.twake.linagora.com/`);
	assert.equal(demo.retirer[0], `a[href^="https://${COMPTES.demo.instance}-drive.twake.linagora.com/"]`);
	assert.equal(demo.vues[0].pause, 2);
	assert.deepEqual(adapterAuCompte(demo, COMPTES.michel), apercu);
	// Pour le compte de Michel, ses propres fichiers ne changent pas.
	assert.deepEqual(adapterAuCompte(apercu, COMPTES.michel), apercu);
});

test('adapterAuCompte laisse les applications communes et les hôtes qui ne font que ressembler', () => {
	const communs = ['https://mail-ng.linagora.com/', 'https://calendar-ng.linagora.com/calendar', 'https://space.linagora.com/', 'https://xmmaudet-drive.twake.linagora.com/', 'https://mmaudet-drive.example.com/', 'mmaudet@linagora.com'];
	assert.deepEqual(adapterAuCompte(communs, COMPTES.demo), communs);
});

test('adapterAuCompte remplace les identifiants des données de démo connus des deux comptes, et eux seuls', () => {
	const comptes = {
		a: { instance: 'alice', donnees: { 'drive-fr': 'dossier-a-fr', 'chat-fr': '!salonA', 'grist-fr': 'grist-a' } },
		b: { instance: 'bob', donnees: { 'drive-fr': 'dossier-b-fr', 'chat-fr': '!salonB' } },
	};
	const scenario = {
		url: 'https://alice-drive.twake.linagora.com/#/folder/dossier-a-fr',
		salon: 'https://chat-ng.linagora.com/rooms/!salonA%3Alinagora.com',
		grist: 'https://alice-grist.twake.linagora.com/o/docs/grist-a',
		etapes: [{ action: 'attendre', secondes: 2, cible: { css: '[data-id="dossier-a-fr"]' } }],
	};
	const pourB = adapterAuCompte(scenario, comptes.b, comptes);
	assert.equal(pourB.url, 'https://bob-drive.twake.linagora.com/#/folder/dossier-b-fr');
	assert.equal(pourB.salon, 'https://chat-ng.linagora.com/rooms/!salonB%3Alinagora.com');
	// Document absent du compte b : l'adresse change d'instance, l'identifiant reste (la vue échouera, visiblement).
	assert.equal(pourB.grist, 'https://bob-grist.twake.linagora.com/o/docs/grist-a');
	assert.equal(pourB.etapes[0].cible.css, '[data-id="dossier-b-fr"]');
	assert.equal(pourB.etapes[0].secondes, 2);
	assert.deepEqual(adapterAuCompte(pourB, comptes.a, comptes), { ...scenario });
});

test('chaque identifiant de données du compte de démo correspond à une donnée du compte de Michel', () => {
	for (const cle of Object.keys(COMPTES.demo.donnees)) assert.ok(cle in COMPTES.michel.donnees, cle);
	const valeurs = Object.values(COMPTES.demo.donnees);
	assert.equal(new Set(valeurs).size, valeurs.length, 'identifiants en double');
});

test('la liste des applications est écrite pour l’instance de Michel et se réécrit pour le compte de démo', () => {
	const demo = adapterAuCompte(APPLICATIONS, COMPTES.demo);
	assert.ok(demo.some((a) => a.url === `https://${COMPTES.demo.instance}-drive.twake.linagora.com/`));
	assert.ok(!JSON.stringify(demo).includes('mmaudet'));
});


// Réglages lus par un processus neuf (config.mjs lit l'environnement à son chargement).
async function lireConfig(env) {
	const base = { ...process.env, STUDIO_SECRETS_DIR: '/secrets' };
	for (const cle of ['STUDIO_COMPTE', 'STUDIO_DISPLAY', 'STUDIO_VNC_PORT']) delete base[cle];
	const code = "const c = await import('./lib/config.mjs'); console.log(JSON.stringify({ compte: c.COMPTE.nom, profil: c.PROFILE_DIR, session: c.SESSION_FILE, ecran: c.DISPLAY, vnc: c.VNC_PORT, verrou: c.VERROU, identifiants: c.IDENTIFIANTS_FILE }))";
	const { stdout } = await run(process.execPath, ['--input-type=module', '-e', code], { cwd: STUDIO, env: { ...base, ...env } });
	return JSON.parse(stdout);
}

test('sans STUDIO_COMPTE, le studio pilote le compte de démo : un contributeur qui oublie la variable ne filme pas sa boîte', async () => {
	assert.equal((await lireConfig({})).compte, 'demo');
	assert.equal((await lireConfig({ STUDIO_COMPTE: '' })).compte, 'demo');
});

test('STUDIO_COMPTE=michel garde le profil, la session, l’écran et le VNC de Michel', async () => {
	const c = await lireConfig({ STUDIO_COMPTE: 'michel' });
	assert.deepEqual(c, { compte: 'michel', profil: '/secrets/chromium-profile', session: '/secrets/session-cookies.json', ecran: ':99', vnc: 5901, verrou: c.verrou, identifiants: null });
	assert.ok(c.verrou.endsWith('/.cache/twake-academy-studio.lock'));
});

test('STUDIO_COMPTE=demo choisit le profil, la session, l’écran, le VNC, le verrou et les identifiants du compte de démo', async () => {
	const c = await lireConfig({ STUDIO_COMPTE: 'demo' });
	assert.deepEqual(c, { compte: 'demo', profil: '/secrets/chromium-profile-demo', session: '/secrets/session-cookies-demo.json', ecran: ':98', vnc: COMPTES.demo.vnc, verrou: c.verrou, identifiants: '/secrets/compte-demo.json' });
	assert.ok(c.verrou.endsWith('/.cache/twake-academy-studio-demo.lock'));
	// STUDIO_DISPLAY garde la main (tests d'intégration, deuxième écran).
	assert.equal((await lireConfig({ STUDIO_COMPTE: 'demo', STUDIO_DISPLAY: ':95' })).ecran, ':95');
});

test('un STUDIO_COMPTE inconnu arrête le studio au lieu de piloter le compte de Michel', async () => {
	await assert.rejects(lireConfig({ STUDIO_COMPTE: 'démo' }), /michel.*demo/);
});

test('chargés pour le compte de démo, aperçus et scénarios ne gardent aucune adresse de l’instance de Michel', async () => {
	const { loadApercu } = await import('../lib/apercu.mjs');
	const { loadScenario } = await import('../lib/scenario.mjs');
	const instanceMichel = /(?<![a-z0-9-])mmaudet(-[a-z0-9]+)?\.twake\.linagora\.com/;
	const apercus = (await readdir(join(STUDIO, 'apercus'))).filter((f) => f.endsWith('.yml')).map((f) => f.slice(0, -4));
	for (const id of apercus) assert.ok(!instanceMichel.test(JSON.stringify(await loadApercu(id, COMPTES.demo))), id);
	for (const module of await readdir(join(STUDIO, 'scenarios'))) {
		for (const f of (await readdir(join(STUDIO, 'scenarios', module))).filter((x) => x.endsWith('.yml'))) {
			const id = `${module}/${f.slice(0, -4)}`;
			assert.ok(!instanceMichel.test(JSON.stringify(await loadScenario(id, COMPTES.demo))), id);
		}
	}
	// L'aperçu de l'agenda vise les agendas de démo du compte de démo (preuve du 2026-11-28).
	const agenda = JSON.stringify(await loadApercu('agenda', COMPTES.demo));
	for (const cle of ['agenda-fr', 'agenda-en']) {
		assert.ok(agenda.includes(COMPTES.demo.donnees[cle]), cle);
		assert.ok(!agenda.includes(COMPTES.michel.donnees[cle]), cle);
	}
});
