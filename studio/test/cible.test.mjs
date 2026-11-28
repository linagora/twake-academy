import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseApercu } from '../lib/apercu.mjs';
import { choisir, decrire, localiserCible, validerCible } from '../lib/cible.mjs';
import { localiser, parseScenario } from '../lib/scenario.mjs';

const erreursDe = (cible, options) => {
	const erreurs = [];
	validerCible(cible, 'cible', erreurs, options);
	return erreurs;
};

test('cible CSS : sélecteur seul, ou avec dans et index', () => {
	assert.deepEqual(erreursDe({ css: 'tr:has-text("Thomas Martin")' }), []);
	assert.deepEqual(erreursDe({ css: { fr: '[aria-label="Supprimer"]', en: '[aria-label="Delete"]' } }), []);
	assert.deepEqual(erreursDe({ css: 'button', dans: { role: 'dialog', name: 'Nouveau contact' }, index: 0 }), []);
	assert.deepEqual(erreursDe({ css: 'button', dans: { css: '[role="row"]:has-text("Thomas")' }, index: -1 }), []);
	assert.deepEqual(erreursDe({ role: 'button', name: 'Plus d’actions', dans: { css: 'tr:has-text("Thomas")' } }), []);
	assert.deepEqual(erreursDe({ texte: 'Démo Academy', dans: { texte: 'Assistants' }, index: 1 }), []);
	// Sans nom : tout élément de ce rôle (aperçus existants : { role: menu }).
	assert.deepEqual(erreursDe({ role: 'menu' }), []);
});

test('cible CSS : erreurs nommées', () => {
	assert.match(erreursDe({ css: '' }).join(), /cible\.css : texte manquant/);
	assert.match(erreursDe({ css: 'a', index: 1.5 }).join(), /cible\.index : entier attendu/);
	assert.match(erreursDe({ css: 'a', index: '2' }).join(), /cible\.index : entier attendu/);
	assert.match(erreursDe({ css: 'a', role: 'button', name: 'X' }).join(), /une seule sorte, pas role et css/);
	assert.match(erreursDe({ css: 'a', dans: { rect: [0, 0, 10, 10] } }).join(), /cible\.dans : .*pas de rectangle/);
	assert.match(erreursDe({ rect: [0, 0, 10, 10], index: 0 }).join(), /un rectangle ne prend ni dans ni index/);
	assert.match(erreursDe({ rect: [0, 0, 10, 10] }, { rect: false }).join(), /pas de rectangle ici/);
	assert.match(erreursDe({ name: 'Créer' }).join(), /\{ role, name \}, \{ texte \}, \{ css \} ou \{ rect \} attendu/);
	assert.match(erreursDe({ css: 'a', exact: 'oui' }).join(), /cible\.exact : true ou false/);
	assert.match(erreursDe({ css: { fr: 'a' } }).join(), /cible\.css\.en : texte manquant/);
});

test('localiserCible : dans délimite la recherche, css par locator, rôle exact par défaut', () => {
	const appels = [];
	const racine = (chemin) => ({
		locator: (css) => (appels.push(`${chemin}.locator(${css})`), racine(`${chemin}>${css}`)),
		getByRole: (role, o) => (appels.push(`${chemin}.getByRole(${role},${o.name},${o.exact})`), racine(`${chemin}>${role}`)),
		getByText: (t, o) => (appels.push(`${chemin}.getByText(${t},${o.exact})`), racine(`${chemin}>${t}`)),
	});
	localiserCible(racine('page'), { css: 'button.supprimer', dans: { role: 'dialog', name: 'Confirmer' }, index: 1 });
	localiserCible(racine('page'), { role: 'button', name: 'Créer', exact: false, dans: { css: 'tr:has-text("Thomas")' } });
	localiserCible(racine('page'), { texte: 'Démo', dans: { texte: 'Liste', dans: { css: 'main' } } });
	assert.deepEqual(appels, [
		'page.getByRole(dialog,Confirmer,true)',
		'page>dialog.locator(button.supprimer)',
		'page.locator(tr:has-text("Thomas"))',
		'page>tr:has-text("Thomas").getByRole(button,Créer,false)',
		'page.locator(main)',
		'page>main.getByText(Liste,true)',
		'page>main>Liste.getByText(Démo,true)',
	]);
});

test('choisir : le seul élément visible, ou celui de l’index (négatif depuis la fin)', () => {
	assert.equal(choisir(['a'], { css: 'x' }), 'a');
	assert.equal(choisir(['a', 'b'], { css: 'x' }), null, 'ambiguë sans index');
	assert.equal(choisir([], { css: 'x' }), null);
	assert.equal(choisir(['a', 'b', 'c'], { css: 'x', index: 1 }), 'b');
	assert.equal(choisir(['a', 'b', 'c'], { css: 'x', index: -1 }), 'c');
	assert.equal(choisir(['a'], { css: 'x', index: 2 }), null, 'index hors de la liste : pas encore affiché');
});

test('decrire nomme la cible dans les messages d’erreur', () => {
	assert.equal(decrire({ css: 'tr.ligne', index: 0, dans: { role: 'dialog', name: 'Contacts' } }), 'css « tr.ligne » (index 0) dans dialog « Contacts »');
	assert.equal(decrire({ role: 'menu' }), 'menu');
	assert.equal(decrire({ texte: 'Démo Academy' }), 'texte « Démo Academy »');
	assert.equal(decrire({ rect: [1, 2, 3, 4] }), 'rectangle [1, 2, 3, 4]');
});

const scenario = (etapes, extra = '') => `
id: essai/action
url: https://exemple.test/
titre: Titre
page: { fr: /fr/essai/, en: /en/essai/ }
${extra}
etapes:
${etapes}
remise_en_etat: []
`;

test('tournage : chaque geste accepte une cible CSS, avec dans et index', () => {
	const s = parseScenario(
		scenario(
			`  - { id: a, titre: A, action: cliquer, cible: { css: 'tr:has-text("Thomas")', index: 0 } }
  - { id: b, titre: B, action: saisir, texte: Bonjour, cible: { css: input, dans: { role: dialog, name: Nouveau } } }
  - { id: c, titre: C, action: survoler, cible: { css: '[role="menuitem"]', dans: { css: '[role="menu"]' }, index: -1 } }
  - { id: d, titre: D, action: montrer, cible: { css: .liste }, capture: { fichier: 01-liste.png, encadre: { css: '.ligne', index: 2 }, englobe: [{ css: a }, { role: button, name: OK }] } }
  - { id: e, titre: E, action: cocher, coche: true, cible: { css: 'input[type=checkbox]' } }
  - { id: f, titre: F, action: verifier, absent: true, cible: { css: .erreur } }
  - { id: g, titre: G, action: attendre, cible: { css: .pret }, si: { css: .chargement, index: 0 } }`,
			`masques:
  - { css: 'tr:has-text("Réel")', dans: { role: table, name: Messages }, index: 0 }`
		)
	);
	assert.equal(s.etapes[2].action, 'survoler');
	assert.equal(s.etapes[0].cible.index, 0);
});

test('tournage : une cible CSS invalide est refusée avec son chemin', () => {
	assert.throws(() => parseScenario(scenario('  - { id: a, titre: A, action: cliquer, cible: { css: a, index: premier } }')), /etapes\[0\]\.cible\.index : entier attendu/);
	assert.throws(() => parseScenario(scenario('  - { id: a, titre: A, action: cliquer, cible: { css: a, dans: { rect: [0, 0, 1, 1] } } }')), /etapes\[0\]\.cible\.dans/);
	// sauf : seulement pour un masque suivi par le calque.
	assert.throws(() => parseScenario(scenario('  - { id: a, titre: A, action: touche, touche: Escape }', `masques:\n  - { css: a, index: 0, sauf: b }`)), /masques\[0\]\.sauf : seulement/);
});

test('localiser garde la cible CSS par langue', () => {
	const s = parseScenario(scenario(`  - { id: a, titre: A, action: cliquer, cible: { css: { fr: '[aria-label="Supprimer"]', en: '[aria-label="Delete"]' }, dans: { role: dialog, name: { fr: Confirmer, en: Confirm } }, index: 0 } }`));
	assert.deepEqual(localiser(s, 'en').etapes[0].cible, { css: '[aria-label="Delete"]', dans: { role: 'dialog', name: 'Confirm' }, index: 0 });
});

test('même syntaxe dans les aperçus : un sélecteur se recopie du tournage à l’aperçu', () => {
	const cible = "{ css: 'tr:has-text(\"Thomas\")', dans: { role: table, name: Contacts }, index: 0 }";
	const apercu = parseApercu(`
id: contacts
page: modules/contacts
vues:
  - fichier: vue.png
    url: https://exemple.test/
    gestes:
      - { action: survoler, cible: ${cible} }
`);
	assert.deepEqual(apercu.vues[0].gestes[0].cible, parseScenario(scenario(`  - { id: a, titre: A, action: survoler, cible: ${cible} }`)).etapes[0].cible);
	// Un aperçu ne prend pas de rectangle : il faut un élément de la page.
	assert.throws(() => parseApercu(`
id: contacts
page: modules/contacts
vues:
  - { fichier: vue.png, url: 'https://exemple.test/', gestes: [{ action: cliquer, cible: { rect: [0, 0, 1, 1] } }] }
`), /gestes\[0\]\.cible : .*pas de rectangle/);
});
