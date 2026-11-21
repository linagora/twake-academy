import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resoudrePlan } from './manifeste.mjs';

const module = (id, langue) => ({
	id, gabarit: 'module', titre: `Titre ${langue}`, sous_titre: 'S', texte: 'T', images: ['./diapo-mobile.png', './diapo-web.png'],
	legendes: ['M', 'W'], cartes: [{ icone: 'eclair', titre: 'C', texte: 'X' }],
});
const pages = new Map([
	['fr/index', { dossier: 'src/content/docs/fr', diapos: [{ id: 'couverture', gabarit: 'couverture', surtitre: 'S', titre: 'T', accent: 'A', texte: 'X' }] }],
	['en/index', { dossier: 'src/content/docs/en', diapos: [{ id: 'couverture', gabarit: 'couverture', surtitre: 'S', titre: 'The', accent: 'A', texte: 'X' }] }],
	['fr/modules/mail', { dossier: 'src/content/docs/fr/modules/mail', module: 'mail', diapos: [module('mail', 'fr')] }],
	['en/modules/mail', { dossier: 'src/content/docs/en/modules/mail', module: 'mail', diapos: [module('mail', 'en')] }],
	['fr/modules/drive', { dossier: 'src/content/docs/fr/modules/drive', module: 'drive', diapos: [module('drive', 'fr')] }],
	['fr/technologie/twake-iam', { dossier: 'src/content/docs/fr/technologie/twake-iam', diapos: [{ id: 'schema', gabarit: 'fixe', fichier: './schema.pptx' }] }],
	['en/technologie/twake-iam', { dossier: 'src/content/docs/en/technologie/twake-iam', diapos: [] }],
]);
const plan = {
	couverture: 'index#couverture',
	parties: [
		{ id: 'workplace', titre: { fr: 'Twake Workplace', en: 'Twake Workplace' }, sous_titre: { fr: 'La suite', en: 'The suite' }, photo: 'presentation/photos/workplace.png', diapos: ['modules/mail#mail', 'modules/drive#drive'] },
		{ id: 'architecture', titre: { fr: 'Architecture', en: 'Architecture' }, sous_titre: { fr: 'Modularité', en: 'Modularity' }, diapos: ['technologie/twake-iam#schema'] },
	],
};

test('ordre complet : couverture, intercalaires numérotés, diapos des pages', () => {
	const { diapos, replis } = resoudrePlan({ plan, pages, langue: 'fr' });
	assert.deepEqual(diapos.map((d) => d.source), ['fr/index#couverture', 'plan.yml#workplace', 'fr/modules/mail#mail', 'fr/modules/drive#drive', 'plan.yml#architecture', 'fr/technologie/twake-iam#schema']);
	assert.deepEqual(diapos.filter((d) => d.gabarit === 'intercalaire').map((d) => d.champs.numero), ['01', '02']);
	assert.deepEqual(replis, []);
});

test('chemins résolus depuis la racine du dépôt', () => {
	const { diapos } = resoudrePlan({ plan, pages, langue: 'fr' });
	const mail = diapos[2];
	assert.deepEqual(mail.champs.images, ['src/content/docs/fr/modules/mail/diapo-mobile.png', 'src/content/docs/fr/modules/mail/diapo-web.png']);
	assert.equal(mail.champs.cartes[0].icone, 'presentation/icones/eclair.png');
	assert.equal(mail.champs.logo, 'presentation/logos/mail.png');
	assert.equal(mail.champs.id, undefined);
	assert.equal(diapos[0].champs.logo, 'presentation/logos/twake-ai.png');
	assert.equal(diapos[1].champs.photo, 'presentation/photos/workplace.png');
	assert.equal(diapos[4].champs.photo, undefined);
	assert.equal(diapos[5].fichier, 'src/content/docs/fr/technologie/twake-iam/schema.pptx');
	assert.equal(pages.get('fr/modules/mail').diapos[0].images[0], './diapo-mobile.png'); // pages non modifiées
});

test('anglais : page absente ou sans la diapo → diapo française, signalée', () => {
	const { diapos, replis } = resoudrePlan({ plan, pages, langue: 'en' });
	assert.equal(diapos[2].source, 'en/modules/mail#mail');
	assert.equal(diapos[3].source, 'fr/modules/drive#drive');
	assert.equal(diapos[5].source, 'fr/technologie/twake-iam#schema');
	assert.deepEqual(replis, ['modules/drive', 'technologie/twake-iam']);
	assert.equal(diapos[1].champs.sous_titre, 'The suite');
});

test('sélection de parties : numérotation depuis 01, partie inconnue refusée', () => {
	const { diapos } = resoudrePlan({ plan, pages, langue: 'fr', parties: ['architecture'] });
	assert.deepEqual(diapos.map((d) => d.source), ['fr/index#couverture', 'plan.yml#architecture', 'fr/technologie/twake-iam#schema']);
	assert.equal(diapos[1].champs.numero, '01');
	assert.throws(() => resoudrePlan({ plan, pages, langue: 'fr', parties: ['jmap'] }), /partie inconnue : jmap/);
});

test('références introuvables ou mal formées', () => {
	const avecChat = { ...plan, parties: [{ ...plan.parties[0], diapos: ['modules/chat#chat'] }] };
	assert.throws(() => resoudrePlan({ plan: avecChat, pages, langue: 'fr' }), /introuvable : modules\/chat#chat/);
	const malFormee = { ...plan, parties: [{ ...plan.parties[0], diapos: ['modules/mail'] }] };
	assert.throws(() => resoudrePlan({ plan: malFormee, pages, langue: 'fr' }), /chemin\/de\/page#id/);
});
