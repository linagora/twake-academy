import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localiser, parseScenario, ScenarioError } from '../lib/scenario.mjs';

const valide = `
id: essai/action
url: https://exemple.test/
titre: { fr: Titre, en: Title }
page: { fr: /fr/essai/, en: /en/essai/ }
masques:
  - { rect: [0, 0, 100, 100] }
etapes:
  - id: ouvrir
    titre: { fr: Ouvrir, en: Open }
    action: cliquer
    cible: { role: button, name: { fr: Paramètres, en: Settings } }
    capture: { fichier: 01-ouvrir.png }
  - id: ecrire
    titre: Écrire
    action: saisir
    cible: { role: textbox, name: Message }
    texte: { fr: Bonjour, en: Hello }
remise_en_etat:
  - { action: cliquer, cible: { texte: Désactiver } }
`;

test('un scénario valide est accepté et complété', () => {
	const s = parseScenario(valide);
	assert.equal(s.etapes.length, 2);
	assert.equal(s.etapes[1].duree, 2);
	assert.deepEqual(s.preparation, []);
});

test('localiser remplace chaque { fr, en } par la langue demandée', () => {
	const en = localiser(parseScenario(valide), 'en');
	assert.equal(en.titre, 'Title');
	assert.equal(en.etapes[0].cible.name, 'Settings');
	assert.equal(en.etapes[1].titre, 'Écrire');
	assert.equal(en.etapes[1].texte, 'Hello');
	assert.deepEqual(en.masques[0].rect, [0, 0, 100, 100]);
});

const erreurs = (texte) => {
	try {
		parseScenario(texte);
		return [];
	} catch (error) {
		assert.ok(error instanceof ScenarioError);
		return error.erreurs;
	}
};

test('texte anglais manquant', () => {
	assert.ok(erreurs(valide.replace('{ fr: Ouvrir, en: Open }', '{ fr: Ouvrir }')).some((e) => e.includes('etapes[0].titre.en')));
});

test('action inconnue', () => {
	assert.ok(erreurs(valide.replace('action: saisir', 'action: pivoter')).some((e) => e.includes('etapes[1].action')));
});

test('identifiants d’étape en double', () => {
	assert.ok(erreurs(valide.replace('id: ecrire', 'id: ouvrir')).some((e) => e.includes('en double')));
});

test('nom de capture invalide', () => {
	assert.ok(erreurs(valide.replace('01-ouvrir.png', 'Capture 1.PNG')).some((e) => e.includes('capture.fichier')));
});

test('rectangle invalide', () => {
	assert.ok(erreurs(valide.replace('[0, 0, 100, 100]', '[0, 0, 100]')).some((e) => e.includes('masques[0].rect')));
});

test('saisir sans texte', () => {
	assert.ok(erreurs(valide.replace('    texte: { fr: Bonjour, en: Hello }\n', '')).some((e) => e.includes('etapes[1].texte')));
});

test('remise en état obligatoire (liste, même vide)', () => {
	assert.ok(erreurs(valide.slice(0, valide.indexOf('remise_en_etat'))).some((e) => e.includes('remise_en_etat')));
});

test('vider demande une cible et pas de texte', () => {
	const avecVider = valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: vider, cible: { role: textbox, name: Sujet } }\n  - { action: vider }");
	const e = erreurs(avecVider);
	assert.deepEqual(e.filter((x) => x.startsWith('remise_en_etat')).length, 1);
	assert.ok(e.some((x) => x.includes('remise_en_etat[1]') && x.includes('cible')));
});

test('retirer : liste de sélecteurs, chacun texte ou { fr, en }', () => {
	const base = valide.replace('masques:', "retirer: ['#a', { fr: '.fr', en: '.en' }]\nmasques:");
	assert.deepEqual(erreurs(base), []);
	assert.deepEqual(localiser(parseScenario(base), 'en').retirer, ['#a', '.en']);
	assert.deepEqual(parseScenario(valide).retirer, []);
	assert.ok(erreurs(valide.replace('masques:', 'retirer: "#a"\nmasques:')).some((e) => e.includes('retirer')));
});

test('url : une adresse ou une par langue', () => {
	const base = valide.replace('url: https://exemple.test/', 'url: { fr: https://exemple.test/fr, en: https://exemple.test/en }');
	assert.deepEqual(erreurs(base), []);
	assert.equal(localiser(parseScenario(base), 'en').url, 'https://exemple.test/en');
	assert.ok(erreurs(base.replace('en: https://exemple.test/en', 'en: exemple')).some((e) => e.startsWith('url')));
});

test('camera_factice : fichier .mjpeg ou .y4m', () => {
	assert.deepEqual(erreurs(valide.replace('masques:', 'camera_factice: out/camera/webcam.mjpeg\nmasques:')), []);
	assert.ok(erreurs(valide.replace('masques:', 'camera_factice: webcam.mp4\nmasques:')).some((e) => e.includes('camera_factice')));
});

test('micro_factice : fichier .wav, un par langue possible', () => {
	assert.deepEqual(erreurs(valide.replace('masques:', 'micro_factice: out/audio/reunion.wav\nmasques:')), []);
	assert.deepEqual(erreurs(valide.replace('masques:', 'micro_factice: { fr: out/audio/fr.wav, en: out/audio/en.wav }\nmasques:')), []);
	assert.ok(erreurs(valide.replace('masques:', 'micro_factice: reunion.mp3\nmasques:')).some((e) => e.startsWith('micro_factice')));
	assert.ok(erreurs(valide.replace('masques:', 'micro_factice: { fr: out/audio/fr.wav, en: en.ogg }\nmasques:')).some((e) => e.startsWith('micro_factice.en')));
});

test('langues : une étape ou un geste propre à une langue disparaît des autres', () => {
	const base = valide.replace('  - id: ecrire\n', '  - id: lancer\n    langues: [fr]\n    titre: Lancez\n    voix: Cliquez sur Commencer.\n    action: cliquer\n    cible: { role: button, name: Commencer }\n  - id: ecrire\n')
		.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: cliquer, cible: { texte: Désactiver } }\n  - { action: touche, touche: Escape, langues: [en] }");
	assert.deepEqual(erreurs(base), []);
	const fr = localiser(parseScenario(base), 'fr');
	const en = localiser(parseScenario(base), 'en');
	assert.deepEqual(fr.etapes.map((e) => e.id), ['ouvrir', 'lancer', 'ecrire']);
	assert.equal(fr.etapes[1].voix, 'Cliquez sur Commencer.');
	assert.deepEqual(en.etapes.map((e) => e.id), ['ouvrir', 'ecrire']);
	assert.equal(fr.remise_en_etat.length, 1);
	assert.deepEqual(en.remise_en_etat.map((e) => e.action), ['cliquer', 'touche']);
	assert.ok(erreurs(base.replace('langues: [fr]', 'langues: [de]')).some((e) => e.includes('etapes[1].langues')));
	assert.ok(erreurs(base.replace('langues: [fr]', 'langues: []')).some((e) => e.includes('etapes[1].langues')));
});

test('deposer demande une cible et un fichier depuis studio/', () => {
	const base = valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: deposer, cible: { texte: Téléverser }, fichier: { fr: out/fichier-fr.pdf, en: out/file-en.pdf } }");
	assert.deepEqual(erreurs(base), []);
	assert.equal(localiser(parseScenario(base), 'en').remise_en_etat[0].fichier, 'out/file-en.pdf');
	assert.ok(erreurs(base.replace(', fichier: { fr: out/fichier-fr.pdf, en: out/file-en.pdf }', '')).some((e) => e.includes('fichier')));
	assert.ok(erreurs(base.replace('out/fichier-fr.pdf', '/tmp/x.pdf')).some((e) => e.includes('fichier.fr')));
});

test('glisser demande une cible et une arrivée (vers), hauteur facultative', () => {
	const base = valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: glisser, cible: { css: .rdv }, vers: { css: { fr: '.jour-2', en: '.day-2' } }, hauteur: { css: '.h14' } }");
	assert.deepEqual(erreurs(base), []);
	assert.equal(localiser(parseScenario(base), 'en').remise_en_etat[0].vers.css, '.day-2');
	assert.deepEqual(erreurs(base.replace(", hauteur: { css: '.h14' }", '')), []);
	assert.ok(erreurs(base.replace(", vers: { css: { fr: '.jour-2', en: '.day-2' } }", '')).some((e) => e.includes('.vers')));
	assert.ok(erreurs(base.replace("hauteur: { css: '.h14' }", 'hauteur: 14')).some((e) => e.includes('.hauteur')));
	// vers et hauteur n'ont de sens qu'avec glisser ; un contrôle ne glisse rien.
	assert.ok(erreurs(valide.replace("cible: { texte: Désactiver } }", "cible: { texte: Désactiver }, vers: { css: .x } }")).some((e) => e.includes('seulement avec glisser')));
	assert.ok(erreurs(valide.replace('remise_en_etat:', "changements:\n  - { nom: x, controle: [{ action: glisser, cible: { css: .a }, vers: { css: .b } }] }\nremise_en_etat:")).some((e) => e.includes('un contrôle ne modifie rien')));
});

test('montrer demande une cible', () => {
	const base = valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: montrer, cible: { role: navigation, name: Dossiers } }");
	assert.deepEqual(erreurs(base), []);
	assert.ok(erreurs(base.replace(', cible: { role: navigation, name: Dossiers }', '')).some((e) => e.includes('cible')));
});

test('cocher demande une cible et coche true ou false', () => {
	const base = valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: cocher, cible: { role: switch, name: Actif }, coche: false }");
	assert.deepEqual(erreurs(base), []);
	assert.ok(erreurs(base.replace('coche: false', 'coche: non')).some((e) => e.includes('coche')));
	assert.ok(erreurs(base.replace(', coche: false', '')).some((e) => e.includes('coche')));
});

test('choisir demande une cible et le libellé de l’option', () => {
	const base = valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: choisir, cible: { css: select }, option: { fr: Déplacer le message, en: Move message } }");
	assert.deepEqual(erreurs(base), []);
	assert.ok(erreurs(base.replace(', option: { fr: Déplacer le message, en: Move message }', '')).some((e) => e.includes('option')));
	assert.ok(erreurs(base.replace('cible: { css: select }, ', '')).some((e) => e.includes('cible')));
	// Un contrôle ne choisit rien : il ne fait que regarder.
	assert.ok(erreurs(valide.replace('remise_en_etat:', 'changements:\n  - { nom: x, controle: [{ action: choisir, cible: { css: select }, option: A }] }\nremise_en_etat:')).some((e) => e.includes('un contrôle ne modifie rien')));
});

test('double : booléen, seulement avec cliquer (double clic)', () => {
	const avec = (l) => valide.replace('etapes:\n', `preparation:\n  - ${l}\netapes:\n`);
	assert.deepEqual(erreurs(avec('{ action: cliquer, cible: { texte: Projet Horizon }, double: true }')), []);
	assert.ok(erreurs(avec('{ action: cliquer, cible: { texte: Projet Horizon }, double: oui }')).some((e) => e.includes('double')));
	assert.ok(erreurs(avec('{ action: montrer, cible: { texte: Projet Horizon }, double: true }')).some((e) => e.includes('double')));
});

test('modificateurs : touches tenues pendant le clic, seulement avec cliquer', () => {
	const avec = (l) => valide.replace('etapes:\n', `preparation:\n  - ${l}\netapes:\n`);
	assert.deepEqual(erreurs(avec('{ action: cliquer, cible: { texte: Projet Horizon }, modificateurs: [Control] }')), []);
	assert.deepEqual(erreurs(avec('{ action: cliquer, cible: { texte: Projet Horizon }, modificateurs: [Control, Shift] }')), []);
	assert.ok(erreurs(avec('{ action: cliquer, cible: { texte: Projet Horizon }, modificateurs: [Ctrl] }')).some((e) => e.includes('modificateurs')));
	assert.ok(erreurs(avec('{ action: cliquer, cible: { texte: Projet Horizon }, modificateurs: Control }')).some((e) => e.includes('modificateurs')));
	assert.ok(erreurs(avec('{ action: montrer, cible: { texte: Projet Horizon }, modificateurs: [Control] }')).some((e) => e.includes('modificateurs')));
});

test('saisir sans cible : frappe là où est le curseur ; les autres gestes gardent leur cible obligatoire', () => {
	const avec = (l) => valide.replace('etapes:\n', `preparation:\n  - ${l}\netapes:\n`);
	assert.deepEqual(erreurs(avec('{ action: saisir, texte: titre }')), []);
	assert.ok(erreurs(avec('{ action: saisir }')).some((e) => e.includes('texte')));
	assert.ok(erreurs(avec('{ action: cliquer }')).some((e) => e.includes('cible')));
	// Une capture sur une saisie sans cible demande une zone.
	assert.ok(erreurs(valide.replace('    cible: { role: textbox, name: Message }\n', '    capture: { fichier: 02-ecrire.png }\n')).some((e) => e.includes('capture')));
});

test('suite : booléen, interdit sur la première étape', () => {
	assert.deepEqual(erreurs(valide.replace('    action: saisir\n', '    suite: true\n    action: saisir\n')), []);
	assert.ok(erreurs(valide.replace('    action: saisir\n', '    suite: oui\n    action: saisir\n')).some((e) => e.includes('suite')));
	assert.ok(erreurs(valide.replace('    action: cliquer\n    cible: { role: button', '    suite: true\n    action: cliquer\n    cible: { role: button')).some((e) => e.includes('etapes[0].suite')));
});

test('jmap demande using et appels, pas de cible', () => {
	const base = valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", "  - { action: jmap, using: [urn:ietf:params:jmap:core], appels: [[VacationResponse/set, { accountId: $compte }]] }");
	assert.deepEqual(erreurs(base), []);
	assert.ok(erreurs(base.replace('using: [urn:ietf:params:jmap:core], ', '')).some((e) => e.includes('using')));
	assert.ok(erreurs(base.replace(', appels: [[VacationResponse/set, { accountId: $compte }]]', '')).some((e) => e.includes('appels')));
});

test('zoom booléen et aperçu désignant une étape', () => {
	assert.deepEqual(erreurs(valide.replace('    action: saisir\n', '    zoom: false\n    action: saisir\n').replace('etapes:\n', 'apercu: ouvrir\netapes:\n')), []);
	assert.ok(erreurs(valide.replace('    action: saisir\n', '    zoom: non\n    action: saisir\n')).some((e) => e.includes('zoom')));
	assert.ok(erreurs(valide.replace('etapes:\n', 'apercu: inconnue\netapes:\n')).some((e) => e.includes('apercu')));
});

test('langue_compte : adresse https et libellés fr et en', () => {
	const avec = (v) => valide.replace('etapes:\n', `langue_compte: ${v}\netapes:\n`);
	assert.deepEqual(erreurs(avec('{ url: "https://reglages.test/#/profile", libelles: { fr: Français, en: English } }')), []);
	assert.ok(erreurs(avec('{ url: "ftp://x", libelles: { fr: Français, en: English } }')).some((e) => e.includes('langue_compte.url')));
	assert.ok(erreurs(avec('{ url: "https://x", libelles: { fr: Français } }')).some((e) => e.includes('langue_compte.libelles')));
});

test('duree : secondes positives, une par langue possible', () => {
	const avec = (v) => valide.replace('    action: saisir\n', `    duree: ${v}\n    action: saisir\n`);
	assert.deepEqual(erreurs(avec('2.5')), []);
	assert.equal(localiser(parseScenario(avec('{ fr: 3.2, en: 2.4 }')), 'en').etapes[1].duree, 2.4);
	assert.ok(erreurs(avec('0')).some((e) => e.includes('etapes[1].duree')));
	assert.ok(erreurs(avec('{ fr: 3 }')).some((e) => e.includes('etapes[1].duree.en')));
});

test('diction : texte localisé facultatif', () => {
	assert.deepEqual(erreurs(valide.replace('    action: saisir\n', '    voix: { fr: Écrivez, en: Write }\n    diction: { fr: Écrivé, en: Write }\n    action: saisir\n')), []);
	assert.ok(erreurs(valide.replace('    action: saisir\n', '    diction: { fr: Écrivé }\n    action: saisir\n')).some((e) => e.includes('diction')));
});

test('masque par sélecteur CSS', () => {
	assert.deepEqual(erreurs(valide.replace('  - { rect: [0, 0, 100, 100] }', '  - { css: "[aria-label=\\"Identités\\"]" }')), []);
	assert.ok(erreurs(valide.replace('  - { rect: [0, 0, 100, 100] }', '  - { css: "" }')).some((e) => e.includes('masques[0]')));
});

test('remise : facultatif booléen, controle JMAP en objet', () => {
	const avec = (l) => valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", l);
	assert.deepEqual(erreurs(avec("  - { action: cliquer, cible: { texte: Désactiver }, facultatif: true }\n  - { action: jmap, using: [c], appels: [[VacationResponse/get, {}]], controle: { 0.list.0.isEnabled: false } }")), []);
	assert.ok(erreurs(avec("  - { action: cliquer, cible: { texte: Désactiver }, facultatif: oui }")).some((e) => e.includes('facultatif')));
	assert.ok(erreurs(avec("  - { action: jmap, using: [c], appels: [[A/get, {}]], controle: [1] }")).some((e) => e.includes('controle')));
});

test('garde_reponse_automatique : booléen', () => {
	assert.deepEqual(erreurs(valide.replace('etapes:\n', 'garde_reponse_automatique: true\netapes:\n')), []);
	assert.ok(erreurs(valide.replace('etapes:\n', 'garde_reponse_automatique: oui\netapes:\n')).some((e) => e.includes('garde_reponse_automatique')));
});

test('capture.englobe : liste de cibles', () => {
	assert.deepEqual(erreurs(valide.replace('capture: { fichier: 01-ouvrir.png }', 'capture: { fichier: 01-ouvrir.png, englobe: [{ role: button, name: A }, { texte: B }] }')), []);
	assert.ok(erreurs(valide.replace('capture: { fichier: 01-ouvrir.png }', 'capture: { fichier: 01-ouvrir.png, englobe: [{ nimporte: 1 }] }')).some((e) => e.includes('englobe')));
});

test('delai : secondes d’attente de la cible, nombre positif', () => {
	assert.deepEqual(erreurs(valide.replace('    capture: { fichier: 01-ouvrir.png }', '    capture: { fichier: 01-ouvrir.png }\n    delai: 60')), []);
	assert.ok(erreurs(valide.replace('    capture: { fichier: 01-ouvrir.png }', '    capture: { fichier: 01-ouvrir.png }\n    delai: 0')).some((e) => e.includes('delai')));
});

test('verifier absent : booléen', () => {
	const avec = (l) => valide.replace('etapes:\n', `preparation:\n  - ${l}\netapes:\n`);
	assert.deepEqual(erreurs(avec('{ action: verifier, cible: { role: button, name: Supprimer }, absent: true }')), []);
	assert.ok(erreurs(avec('{ action: verifier, cible: { role: button, name: Supprimer }, absent: oui }')).some((e) => e.includes('absent')));
});

test('garde_envoi : booléen', () => {
	assert.deepEqual(erreurs(valide.replace('etapes:\n', 'garde_envoi: true\netapes:\n')), []);
	assert.ok(erreurs(valide.replace('etapes:\n', 'garde_envoi: oui\netapes:\n')).some((e) => e.includes('garde_envoi')));
});

test('garde_chat : booléen', () => {
	assert.deepEqual(erreurs(valide.replace('etapes:\n', 'garde_chat: true\netapes:\n')), []);
	assert.ok(erreurs(valide.replace('etapes:\n', 'garde_chat: oui\netapes:\n')).some((e) => e.includes('garde_chat')));
});

test('texte localisé : une virgule non protégée (clé en trop) est signalée', () => {
	const avec = valide.replace('    titre: { fr: Ouvrir, en: Open }', '    titre: { fr: Relisez, puis envoyez, en: Review, then send }');
	assert.ok(erreurs(avec).some((e) => e.includes('etapes[0].titre') && e.includes('guillemets')));
});

test('si : geste joué seulement si une cible est visible (cible valide attendue)', () => {
	const avec = (l) => valide.replace("  - { action: cliquer, cible: { texte: Désactiver } }", l);
	assert.deepEqual(erreurs(avec("  - { action: touche, touche: Escape, si: { role: textbox, name: Consigne } }")), []);
	assert.ok(erreurs(avec("  - { action: touche, touche: Escape, si: { nimporte: 1 } }")).some((e) => e.includes('.si')));
});

test('masque CSS : sauf facultatif, sélecteur non vide', () => {
	assert.deepEqual(erreurs(valide.replace('  - { rect: [0, 0, 100, 100] }', '  - { css: "li", sauf: "[role=dialog]" }')), []);
	assert.ok(erreurs(valide.replace('  - { rect: [0, 0, 100, 100] }', '  - { css: "li", sauf: "" }')).some((e) => e.includes('sauf')));
});

test('aller : adresse https (ou { fr, en }) facultative, celle du scénario par défaut', () => {
	const avec = (l) => valide.replace('  - { action: cliquer, cible: { texte: Désactiver } }', l);
	assert.deepEqual(erreurs(avec('  - { action: aller }')), []);
	assert.deepEqual(erreurs(avec('  - { action: aller, url: { fr: "https://exemple.test/fr", en: "https://exemple.test/en" } }')), []);
	assert.ok(erreurs(avec('  - { action: aller, url: exemple.test }')).some((e) => e.includes('remise_en_etat[0].url')));
});

const avecChangements = (bloc) => `${valide}changements:\n${bloc}`;

test('changements : nom, defaire facultatif, controle obligatoire', () => {
	const s = parseScenario(
		avecChangements(`  - nom: { fr: l’assistant « Démo Academy », en: the “Academy demo” assistant }
    defaire:
      - { action: cliquer, cible: { role: button, name: Supprimer }, si: { role: button, name: Supprimer } }
    controle:
      - { action: aller }
      - { action: cliquer, cible: { texte: Assistant } }
      - { action: verifier, absent: true, cible: { css: '[aria-label$="Démo Academy"]' } }
      - { action: jmap, using: [urn:ietf:params:jmap:core], appels: [[VacationResponse/get, { accountId: $compte }]], controle: { 0.list.0.isEnabled: false } }
  - nom: réglage
    controle: [{ action: verifier, cible: { role: switch, name: Activer }, coche: false }]
`)
	);
	assert.equal(s.changements.length, 2);
	assert.deepEqual(s.changements[1].defaire, []);
	assert.equal(localiser(s, 'en').changements[0].nom, 'the “Academy demo” assistant');
	assert.deepEqual(parseScenario(valide).changements, []);
});

test('changements : un contrôle ne modifie rien', () => {
	const e = (bloc) => erreurs(avecChangements(`${bloc}\n`));
	assert.ok(e('  - { nom: x, controle: [] }').some((m) => m.includes('changements[0].controle : au moins un geste')));
	assert.ok(e('  - { nom: x }').some((m) => m.includes('changements[0].controle')));
	assert.ok(e('  - { controle: [{ action: touche, touche: Escape }] }').some((m) => m.includes('changements[0].nom')));
	assert.ok(e('  - { nom: x, controle: [{ action: saisir, texte: a, cible: { css: input } }] }').some((m) => m.includes('un contrôle ne modifie rien')));
	assert.ok(e('  - { nom: x, controle: [{ action: cocher, coche: false, cible: { css: input } }] }').some((m) => m.includes('un contrôle ne modifie rien')));
	assert.ok(e('  - { nom: x, controle: [{ action: jmap, using: [a], appels: [[VacationResponse/set, {}]] }] }').some((m) => m.includes('lecture seulement')));
	assert.ok(erreurs(`${valide}changements: []\n`).some((m) => m.includes('changements : liste')));
});

test('langue_temoins : { fr: cible, en: cible }, un côté peut manquer, pas de rectangle', () => {
	const avec = (bloc) => erreurs(`${valide}langue_temoins:\n${bloc}\n`);
	assert.deepEqual(avec('  - { fr: { role: button, name: Rédiger }, en: { css: "[aria-label=Compose]" } }\n  - { en: { role: tab, name: Rooms } }'), []);
	assert.ok(avec('  - { fr: { rect: [0, 0, 1, 1] } }').some((m) => m.includes('langue_temoins[0].fr')));
	assert.ok(avec('  - { de: { css: a } }').some((m) => m.includes('langue_temoins[0]')));
	// Localiser le scénario réduirait les témoins à une langue : le tournage les lit dans le scénario brut.
	assert.deepEqual(parseScenario(`${valide}langue_temoins:\n  - { fr: { css: a }, en: { css: b } }\n`).langue_temoins, [{ fr: { css: 'a' }, en: { css: 'b' } }]);
});

test('capture.encadre : cible de l’encadré rouge, distincte de la cible du geste', () => {
	assert.deepEqual(erreurs(valide.replace('capture: { fichier: 01-ouvrir.png }', 'capture: { fichier: 01-ouvrir.png, encadre: { texte: Nom } }')), []);
	assert.ok(erreurs(valide.replace('capture: { fichier: 01-ouvrir.png }', 'capture: { fichier: 01-ouvrir.png, encadre: { nimporte: 1 } }')).some((e) => e.includes('encadre')));
});

test('coller : booléen, seulement pour saisir', () => {
	assert.deepEqual(erreurs(valide.replace('    action: saisir\n', '    coller: true\n    action: saisir\n')), []);
	assert.ok(erreurs(valide.replace('    action: saisir\n', '    coller: oui\n    action: saisir\n')).some((e) => e.includes('etapes[1].coller')));
	assert.ok(erreurs(valide.replace('    action: cliquer\n', '    coller: true\n    action: cliquer\n')).some((e) => e.includes('etapes[0].coller')));
});

test('fichiers : chemins depuis studio/, seulement pour cliquer, jamais dans un contrôle', () => {
	assert.deepEqual(erreurs(valide.replace('    action: cliquer\n', '    fichiers: [donnees/contacts.vcf]\n    action: cliquer\n')), []);
	for (const mauvais of ['[]', '[/etc/passwd]', '[../secret.vcf]', '[donnees/../../x]', 'donnees/contacts.vcf'])
		assert.ok(erreurs(valide.replace('    action: cliquer\n', `    fichiers: ${mauvais}\n    action: cliquer\n`)).some((e) => e.includes('etapes[0].fichiers')), mauvais);
	assert.ok(erreurs(valide.replace('    action: saisir\n', '    fichiers: [donnees/contacts.vcf]\n    action: saisir\n')).some((e) => e.includes('etapes[1].fichiers')));
	const avecControle = `${valide}changements:\n  - { nom: x, controle: [{ action: cliquer, cible: { css: button }, fichiers: [donnees/contacts.vcf] }] }\n`;
	assert.ok(erreurs(avecControle).some((e) => e.includes('un contrôle ne modifie rien')));
});

test('ajouter : booléen, seulement avec saisir (texte inséré au curseur)', () => {
	const avec = (l) => valide.replace('etapes:\n', `preparation:\n  - ${l}\netapes:\n`);
	assert.deepEqual(erreurs(avec('{ action: saisir, cible: { texte: Projet Horizon }, texte: Merci, ajouter: true }')), []);
	assert.ok(erreurs(avec('{ action: saisir, cible: { texte: Projet Horizon }, texte: Merci, ajouter: oui }')).some((e) => e.includes('ajouter')));
	assert.ok(erreurs(avec('{ action: cliquer, cible: { texte: Projet Horizon }, ajouter: true }')).some((e) => e.includes('ajouter')));
});
