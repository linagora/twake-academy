import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { after, test } from 'node:test';
import { LIMITES } from '../src/config.mjs';
import { ErreurOutil, Moteur, resoudreUrl } from '../src/moteur.mjs';
import { SITE, petitMoteur, petitSite } from './donnees.mjs';

const dist = petitSite();
const moteur = petitMoteur(dist);
after(() => rmSync(dist, { recursive: true, force: true }));

test('rechercher : langue devinée de la question, ou imposée', async () => {
	const fr = await moteur.rechercher({ question: 'comment partager un fichier avec un lien' });
	assert.equal(fr.langue, 'fr');
	assert.ok(fr.passages.length > 0 && fr.passages.every((p) => p.langue === 'fr'));
	assert.match(fr.passages[0].url, /\/fr\/(modules\/drive\/lien-securise|faq)\//);
	const en = await moteur.rechercher({ question: 'comment partager un fichier avec un lien', langue: 'en' });
	assert.deepEqual(
		en.passages.map((p) => p.url),
		[`${SITE}/en/modules/drive/lien-securise/#steps`]
	);
	const deux = await moteur.rechercher({ question: 'Twake Drive' });
	assert.equal(deux.langue, null);
	assert.deepEqual(new Set(deux.passages.map((p) => p.langue)), new Set(['fr', 'en']));
});

test('rechercher : filtre de module, champs de chaque passage', async () => {
	const { passages } = await moteur.rechercher({ question: 'ouvrez Paramètres', module: 'mail' });
	assert.ok(passages.length > 0);
	assert.ok(passages.every((p) => p.module === 'mail'));
	assert.deepEqual(Object.keys(passages[0]).sort(), ['extrait', 'langue', 'module', 'score', 'section', 'titre', 'url']);
	assert.equal(passages[0].titre, 'Activer un message d’absence');
	assert.equal(passages[0].section, 'Étapes');
	assert.ok(passages[0].score > 0);
});

test('rechercher : au plus deux passages par page, sections de la FAQ avec leur parent', async () => {
	const { passages } = await moteur.rechercher({ question: 'fichier fichier Drive', langue: 'fr', limite: 20 });
	const faq = passages.filter((p) => p.url.includes('/fr/faq/'));
	assert.equal(faq.length, LIMITES.passagesParPage);
	assert.ok(faq.every((p) => p.section.startsWith('Fichiers › ')));
});

test('rechercher : limites et erreurs', async () => {
	await assert.rejects(moteur.rechercher({ question: 'x'.repeat(LIMITES.question + 1) }), ErreurOutil);
	await assert.rejects(moteur.rechercher({ question: '   ' }), ErreurOutil);
	await assert.rejects(moteur.rechercher({ question: 'mail', module: 'inconnu' }), /Module inconnu/);
	const { passages } = await moteur.rechercher({ question: 'Drive fichier mail salle', limite: 1000 });
	assert.ok(passages.length <= LIMITES.resultatsMax);
	assert.equal((await moteur.rechercher({ question: 'Drive', limite: 1 })).passages.length, 1);
});

test('resoudreUrl : pages du site public seulement', () => {
	assert.equal(resoudreUrl(`${SITE}/fr/faq/#envoyer`, SITE), '/fr/faq/');
	assert.equal(resoudreUrl(`${SITE}/fr/faq`, SITE), '/fr/faq/');
	assert.equal(resoudreUrl('/fr/faq/index.html', SITE), '/fr/faq/');
	assert.equal(resoudreUrl('fr/faq/?q=1', SITE), '/fr/faq/');
	assert.equal(resoudreUrl('http://twake-academy.twake.app/fr/faq/', SITE), '/fr/faq/');
	for (const refusee of [
		'https://twake-academy-interne.twake.app/fr/faq/',
		'https://example.com/fr/faq/',
		'https://twake-academy.twake.app.example.com/fr/faq/',
		'https://twake-academy.twake.app:8443/fr/faq/',
		'javascript:alert(1)',
		'file:///etc/passwd',
		'//example.com/fr/faq/',
	]) {
		assert.throws(() => resoudreUrl(refusee, SITE), ErreurOutil, refusee);
	}
});

test('page : texte, sections, vidéos publiées, traduction ; page inconnue refusée', () => {
	const page = moteur.page(`${SITE}/fr/modules/drive/lien-securise/#bon-a-savoir`);
	assert.equal(page.titre, 'Partager un fichier par lien sécurisé');
	assert.equal(page.traduction, `${SITE}/en/modules/drive/lien-securise/`);
	assert.deepEqual(
		page.sections.map((s) => s.url),
		[`${SITE}/fr/modules/drive/lien-securise/`, `${SITE}/fr/modules/drive/lien-securise/#etapes`, `${SITE}/fr/modules/drive/lien-securise/#bon-a-savoir`]
	);
	assert.equal(moteur.page('/fr/faq/').traduction, null);
	assert.throws(() => moteur.page('/fr/_tests/fuite/'), /Page inconnue/);
	assert.throws(() => moteur.page('https://twake-academy-interne.twake.app/fr/faq/'), /URL refusée/);
});

test('videos : filtres de module et de langue, vidéos à venir absentes', () => {
	assert.deepEqual(
		moteur.videos().map((v) => v.lien.split('=')[1]),
		['vidEN1', 'vidFR1', 'vidFR2']
	);
	assert.deepEqual(
		moteur.videos({ module: 'drive', langue: 'fr' }).map((v) => [v.titre, v.page]),
		[['Partager par lien sécurisé', `${SITE}/fr/modules/drive/lien-securise/`]]
	);
	assert.throws(() => moteur.videos({ module: 'inconnu' }), /Module inconnu/);
});

test('sans vecteurs : recherche par mots seulement', async () => {
	const seul = new Moteur(moteur.index);
	const { passages } = await seul.rechercher({ question: 'corbeille', langue: 'fr' });
	assert.equal(passages[0].url, `${SITE}/fr/faq/#corbeille`);
});
