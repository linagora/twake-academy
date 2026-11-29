import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attenduDe, cheminsLivrables, decisionPublier, idsYoutube, lireReponseLecteur, manques, normaliser, premierSousTitre, videoExistante } from '../lib/youtube-studio.mjs';

const scenario = { id: 'mail/boite-partagee', titre: 'Work in a shared mailbox', page: '/en/modules/mail/boite-partagee/', etapes: [{ titre: 'Switch mailbox' }, { titre: 'Choose a mailbox' }] };
const attendu = attenduDe(scenario, 'en');

test('métadonnées attendues : celles de la publication par l’API, playlist du module, nom du fichier livré', () => {
	assert.equal(attendu.titre, 'Work in a shared mailbox · Twake Mail');
	assert.match(attendu.description, /^Work in a shared mailbox in Twake Mail, step by step\./);
	assert.match(attendu.description, /Steps:\n1\. Switch mailbox\n2\. Choose a mailbox/);
	assert.equal(attendu.langue, 'en');
	assert.equal(attendu.playlist, 'Twake Mail — Tutorials');
	assert.equal(attendu.fichier, 'twake-mail-boite-partagee-en.mp4');
	const fr = attenduDe({ ...scenario, titre: 'Travailler dans une boîte partagée', page: '/fr/modules/mail/boite-partagee/' }, 'fr');
	assert.equal(fr.titre, 'Travailler dans une boîte partagée · Twake Mail');
	assert.equal(fr.playlist, 'Twake Mail — Tutoriels');
	assert.equal(fr.fichier, 'twake-mail-boite-partagee-fr.mp4');
});

test('livrables : out/ d’abord, sinon le dossier des téléchargements du module', () => {
	const presents = new Set(['/out/twake-mail-boite-partagee-en.vtt', '/dl/twake-mail-boite-partagee-en.vtt', '/dl/twake-mail-boite-partagee-en.png']);
	const c = cheminsLivrables('mail/boite-partagee', 'en', (p) => presents.has(p), { out: '/out', telechargements: '/dl' });
	assert.deepEqual(c, { mp4: null, vtt: '/out/twake-mail-boite-partagee-en.vtt', png: '/dl/twake-mail-boite-partagee-en.png' });
});

test('texte comparable : fins de ligne, espaces insécables et blancs de fin ignorés', () => {
	assert.equal(normaliser('Steps:  \r\n1. Un  \n\n'), 'Steps:\n1. Un');
	assert.equal(normaliser(undefined), '');
});

const chaine = [
	{ id: 'Qo17px_H5Rw', titre: 'Travailler dans une boîte partagée · Twake Mail', fichier: 'twake-mail-boite-partagee-fr.mp4', televersement: 'processed' },
	{ id: 'N52vfq4EunA', titre: 'twake-mail-boite-partagee-en', fichier: 'twake-mail-boite-partagee-en.mp4', televersement: 'processed' },
	{ id: 'RQR3Hvp6gmQ', titre: 'Search your messages · Twake Mail', fichier: 'video.mp4', televersement: 'processed' },
];

test('vidéo existante : trouvée par le nom du fichier, même si son titre n’est pas encore posé', () => {
	assert.equal(videoExistante(chaine, attendu)?.id, 'N52vfq4EunA');
});

test('vidéo existante : sans nom de fichier connu (liste de Studio), le titre par défaut de Studio est celui du fichier', () => {
	const studio = chaine.map(({ fichier, ...v }) => v);
	assert.equal(videoExistante(studio, attendu)?.id, 'N52vfq4EunA');
	assert.equal(videoExistante([{ id: 'x', titre: 'Work in a shared mailbox · Twake Mail', televersement: 'VIDEO_STATUS_PROCESSED' }], attendu)?.id, 'x');
	assert.equal(videoExistante([{ id: 'y', titre: 'twake-mail-boite-partagee-en', televersement: 'VIDEO_STATUS_FAILED' }], attendu), null);
});

test('vidéo existante : trouvée par le titre quand le fichier porte un autre nom', () => {
	assert.equal(videoExistante(chaine, { titre: 'Search your messages · Twake Mail', fichier: 'twake-mail-rechercher-en.mp4' })?.id, 'RQR3Hvp6gmQ');
});

test('vidéo existante : aucune (il faut téléverser), et un envoi échoué ne compte pas', () => {
	assert.equal(videoExistante(chaine, { titre: 'Set up sorting rules · Twake Mail', fichier: 'twake-mail-regles-tri-en.mp4' }), null);
	assert.equal(videoExistante([{ ...chaine[1], televersement: 'failed' }], attendu), null);
});

test('vidéo existante : plusieurs candidates, on ne choisit pas', () => {
	const doublons = [chaine[1], { id: 'autre', titre: attendu.titre, fichier: 'x.mp4', televersement: 'uploaded' }];
	assert.throws(() => videoExistante(doublons, attendu), /N52vfq4EunA.*autre.*--video/s);
});

test('premier sous-titre d’un fichier WebVTT', () => {
	assert.equal(premierSousTitre('WEBVTT\n\n1\n00:00:05.733 --> 00:00:10.052\nAt the top right, click\nViewing my email.\n\n2\n00:00:10.252 --> 00:00:16.092\nSuite'), 'At the top right, click\nViewing my email.');
	assert.equal(premierSousTitre('WEBVTT\r\n\r\n00:00:01.000 --> 00:00:02.000\r\nBonjour\r\n'), 'Bonjour');
	assert.equal(premierSousTitre('WEBVTT\n'), null);
});

test('réponse du lecteur : lisible, chaîne, pistes publiées (les automatiques à part)', () => {
	const reponse = { playabilityStatus: { status: 'OK' }, videoDetails: { channelId: 'UCYO9DtLK0SN7tgs1ugnTf6A', lengthSeconds: '56', title: 'Work « } »' }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ languageCode: 'en', kind: 'asr' }, { languageCode: 'en', vssId: '.en' }] } } };
	const html = `<script>var ytInitialPlayerResponse = ${JSON.stringify(reponse)};var meta = {};</script>`;
	assert.deepEqual(lireReponseLecteur(html), { lisible: true, raison: null, duree: 56, chaine: 'UCYO9DtLK0SN7tgs1ugnTf6A', titre: 'Work « } »', pistes: [{ langue: 'en', auto: true }, { langue: 'en', auto: false }] });
	const enTraitement = lireReponseLecteur(`ytInitialPlayerResponse = ${JSON.stringify({ playabilityStatus: { status: 'UNPLAYABLE', reason: 'Traitement' } })};`);
	assert.equal(enTraitement.lisible, false);
	assert.deepEqual(enTraitement.pistes, []);
	assert.equal(lireReponseLecteur('<html>connexion</html>'), null);
});

const complet = { lisible: true, titre: attendu.titre, description: `${attendu.description}\n`, langue: 'en', langueMetadonnees: 'en', enfants: false, ia: true, sousTitres: ['en'], miniature: true, playlists: ['Twake Mail — Tutorials'], visibilite: 'privee' };

test('décision : tout est posé, la vidéo passe en Publique', () => {
	assert.deepEqual(manques(complet, attendu), []);
	assert.deepEqual(decisionPublier(complet, attendu), { publier: true, deja: false, manques: [] });
});

test('décision : un seul contrôle manquant et la vidéo reste privée', () => {
	const cas = [
		[{ lisible: false }, 'téléversement'],
		[{ titre: 'twake-mail-boite-partagee-en' }, 'titre'],
		[{ description: '' }, 'description'],
		[{ langue: 'fr' }, 'langue'],
		[{ langueMetadonnees: null }, 'langue'],
		[{ enfants: null }, 'public visé'],
		[{ enfants: true }, 'public visé'],
		[{ ia: false }, 'utilisation de l’IA'],
		[{ ia: null }, 'utilisation de l’IA'],
		[{ sousTitres: ['fr'] }, 'sous-titres'],
		[{ miniature: false }, 'miniature'],
		[{ playlists: ['Twake Mail — Tutoriels'] }, 'playlist'],
	];
	for (const [ecart, manque] of cas) {
		const d = decisionPublier({ ...complet, ...ecart }, attendu);
		assert.equal(d.publier, false, manque);
		assert.deepEqual(d.manques, [manque]);
	}
});

test('décision : une vidéo déjà publique le reste, sans republication', () => {
	assert.deepEqual(decisionPublier({ ...complet, visibilite: 'publique' }, attendu), { publier: false, deja: true, manques: [] });
	assert.deepEqual(decisionPublier({ ...complet, visibilite: 'publique', playlists: [] }, attendu), { publier: false, deja: true, manques: ['playlist'] });
});

test('identifiants YouTube des pages : frontmatter seulement, sans les vidéos à venir', () => {
	const page = `---
title: Travailler dans une boîte partagée
videos:
  - youtube: Qo17px_H5Rw
    miniature: ./miniature.png
  - youtube: A_COMPLETER
  - youtube: "-nidBxydc6k"
---

Exemple de frontmatter :

\`\`\`yaml
videos:
  - youtube: abcdefghijk
\`\`\`
`;
	assert.deepEqual(idsYoutube(page), ['Qo17px_H5Rw', '-nidBxydc6k']);
	assert.deepEqual(idsYoutube('Pas de frontmatter\n  - youtube: Qo17px_H5Rw'), []);
});
