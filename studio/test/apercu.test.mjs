import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cssRetrait, parseApercu, ScenarioError } from '../lib/apercu.mjs';

const valide = `
id: mail
page: modules/mail
retirer: ['nav[aria-label="Libellés"]']
vues:
  - fichier: apercu-web.png
    url: https://mail.exemple.test/
    gestes:
      - { action: cliquer, cible: { role: link, name: { fr: Démo Academy, en: Academy demo } } }
      - { action: attendre, cible: { role: table, name: Messages } }
    pause: 3
  - fichier: apercu-message.png
    url: https://mail.exemple.test/
    zone: [0, 0, 1280, 800]
`;

const erreurs = (texte) => {
	try {
		parseApercu(texte);
		return [];
	} catch (error) {
		assert.ok(error instanceof ScenarioError);
		return error.erreurs;
	}
};

test('un aperçu valide est accepté, pause par défaut à 2 s', () => {
	const a = parseApercu(valide);
	assert.equal(a.vues.length, 2);
	assert.equal(a.vues[0].pause, 3);
	assert.equal(a.vues[1].pause, 2);
	assert.deepEqual(a.vues[1].gestes, []);
	assert.deepEqual(a.retirer, ['nav[aria-label="Libellés"]']);
});

test('fichier : nom en .png sans dossier', () => {
	assert.ok(erreurs(valide.replace('apercu-web.png', '../apercu.png')).some((e) => e.includes('vues[0].fichier')));
	assert.ok(erreurs(valide.replace('apercu-web.png', 'apercu.jpg')).some((e) => e.includes('vues[0].fichier')));
});

test('page : chemin relatif sous la langue, sans barre initiale', () => {
	assert.ok(erreurs(valide.replace('page: modules/mail', 'page: /fr/modules/mail/')).some((e) => e.startsWith('page')));
});

test('gestes admis seulement, avec une cible', () => {
	assert.ok(erreurs(valide.replace('action: attendre', 'action: envoyer')).some((e) => e.includes('vues[0].gestes[1].action')));
	assert.ok(erreurs(valide.replace('{ action: attendre, cible: { role: table, name: Messages } }', '{ action: attendre }')).some((e) => e.includes('vues[0].gestes[1].cible')));
});

test('zone : quatre nombres dans l’écran', () => {
	assert.ok(erreurs(valide.replace('[0, 0, 1280, 800]', '[0, 0, 3000, 800]')).some((e) => e.includes('vues[1].zone')));
});

test('fichiers en double refusés', () => {
	assert.ok(erreurs(valide.replace('apercu-message.png', 'apercu-web.png')).some((e) => e.includes('en double')));
});

test('cssRetrait cache les éléments sans laisser de trou dans la mise en page', () => {
	assert.equal(cssRetrait(['a', 'b .c']), 'a, b .c { display: none !important; }');
	assert.equal(cssRetrait([]), '');
});

test('url par langue acceptée, langue manquante refusée', () => {
	const parLangue = valide.replace('url: https://mail.exemple.test/\n    gestes', 'url: { fr: https://a.test/fr, en: https://a.test/en }\n    gestes');
	assert.equal(parseApercu(parLangue).vues[0].url.en, 'https://a.test/en');
	assert.ok(erreurs(parLangue.replace(', en: https://a.test/en', '')).some((e) => e.includes('vues[0].url')));
});

test('retirer : sélecteur par langue accepté', () => {
	const parLangue = valide.replace(`retirer: ['nav[aria-label="Libellés"]']`, `retirer: ['a', { fr: 'b', en: 'c' }]`);
	assert.deepEqual(parseApercu(parLangue).retirer[1], { fr: 'b', en: 'c' });
	assert.ok(erreurs(parLangue.replace(`, en: 'c'`, '')).some((e) => e.startsWith('retirer')));
});

test('geste facultatif : booléen attendu', () => {
	assert.equal(parseApercu(valide.replace('{ action: attendre, cible: { role: table, name: Messages } }', '{ action: cliquer, cible: { texte: OK }, facultatif: true }')).vues[0].gestes[1].facultatif, true);
	assert.ok(erreurs(valide.replace('{ action: attendre, cible: { role: table, name: Messages } }', '{ action: cliquer, cible: { texte: OK }, facultatif: oui }')).some((e) => e.includes('vues[0].gestes[1].facultatif')));
});

test('gestes touche, survoler et saisir ; cible par sélecteur CSS', () => {
	const geste = '{ action: attendre, cible: { role: table, name: Messages } }';
	assert.equal(parseApercu(valide.replace(geste, '{ action: touche, touche: Escape }')).vues[0].gestes[1].touche, 'Escape');
	assert.ok(erreurs(valide.replace(geste, '{ action: touche }')).some((e) => e.includes('vues[0].gestes[1].touche')));
	assert.equal(parseApercu(valide.replace(geste, `{ action: survoler, cible: { css: 'tr button' } }`)).vues[0].gestes[1].cible.css, 'tr button');
	assert.ok(erreurs(valide.replace(geste, '{ action: saisir, cible: { role: textbox, name: Rechercher } }')).some((e) => e.includes('vues[0].gestes[1].texte')));
});

test('retirer propre à une vue : liste de sélecteurs, vide par défaut', () => {
	assert.deepEqual(parseApercu(valide).vues[0].retirer, []);
	assert.ok(erreurs(valide.replace('pause: 3', 'pause: 3\n    retirer: oui')).some((e) => e.includes('.retirer')));
});

test('style propre à une vue : texte CSS non vide', () => {
	assert.equal(parseApercu(valide.replace('pause: 3', 'pause: 3\n    style: "input { color: transparent }"')).vues[0].style, 'input { color: transparent }');
	assert.ok(erreurs(valide.replace('pause: 3', 'pause: 3\n    style: ""')).some((e) => e.includes('.style')));
});
