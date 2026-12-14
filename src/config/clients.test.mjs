import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODULES } from '../data/modules.ts';
import { compositionFor, examples } from '../dev/home-examples.mjs';
import { parse, stringify } from 'yaml';
import { citeCommePartenaire, clientPageId, excludedFromClient, inClientModules, isClientPageId, listClientIds, loadClient, loadClients } from './clients.mjs';

const VALIDE = 'nom: { fr: Exemple, en: Example }\ngroupe: exemple\nmodules: [mail, drive]\n';

/** Dossier clients/ temporaire : { id: contenu de client.yml | { nom de fichier: contenu } }. */
function dossier(clients) {
	const dir = mkdtempSync(join(tmpdir(), 'kb-clients-'));
	for (const [id, files] of Object.entries(clients)) {
		mkdirSync(join(dir, id), { recursive: true });
		for (const [name, text] of Object.entries(typeof files === 'string' ? { 'client.yml': files } : files)) {
			writeFileSync(join(dir, id, name), text);
		}
	}
	return dir;
}

test('listClientIds : sous-dossiers triés, ceux en _ ou . ignorés', () => {
	const dir = dossier({ zeta: VALIDE.replace('exemple', 'zeta'), alpha: VALIDE, _modele: VALIDE });
	assert.deepEqual(listClientIds(dir), ['alpha', 'zeta']);
	assert.deepEqual(listClientIds(join(dir, 'absent')), []);
});

test('loadClient lit une configuration complète', () => {
	const dir = dossier({
		exemple: {
			'client.yml': VALIDE + 'logo: logo.svg\ninstance:\n  mail: https://mail.exemple.example\naccueil:\n  fr: Bienvenue.\n',
			'logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
		},
	});
	assert.deepEqual(loadClient('exemple', dir), {
		id: 'exemple',
		nom: { fr: 'Exemple', en: 'Example' },
		groupe: 'exemple',
		modules: ['mail', 'drive'],
		logo: 'logo.svg',
		instance: { mail: 'https://mail.exemple.example' },
		accueil: { fr: 'Bienvenue.' },
		partenaire: [],
	});
});

test('loadClient : « modules: tous » donne tous les modules', () => {
	const dir = dossier({ exemple: VALIDE.replace('[mail, drive]', 'tous') });
	assert.deepEqual(loadClient('exemple', dir).modules, MODULES.map((module) => module.key));
});

test('hero : les champs facultatifs sont validés sans modifier les configurations existantes', () => {
	const dir = dossier({ exemple: VALIDE + 'hero:\n  titre: { fr: Bienvenue, en: Welcome }\n  recherche: false\n' });
	assert.deepEqual(loadClient('exemple', dir).hero, { titre: { fr: 'Bienvenue', en: 'Welcome' }, recherche: false });
	refuse(VALIDE + 'hero:\n  recherche: non\n', 'hero.recherche');
	refuse(VALIDE + 'hero:\n  disposition: inconnu\n', 'hero.disposition');
	refuse(VALIDE + 'hero:\n  titre: Bonjour\n', 'hero.titre');
	refuse(VALIDE + 'hero:\n  script: danger\n', 'hero.script');
});

test('liens nommés : le hero ne peut utiliser que des destinations déclarées', () => {
	const valid = VALIDE + 'liens:\n  guide: { page: modules/mail }\n  accueil: { url: https://example.org/ }\nhero:\n  boutons:\n    - titre: { fr: Guide, en: Guide }\n      lien: guide\n';
	const client = loadClient('exemple', dossier({ exemple: valid }));
	assert.deepEqual(client.liens.guide, { page: 'modules/mail' });
	assert.equal(client.hero.boutons[0].lien, 'guide');
	refuse(valid.replace('lien: guide', 'lien: absent'), 'lien déclaré attendu');
	refuse(valid.replace('https://example.org/', 'javascript:alert(1)'), 'adresse HTTPS');
	refuse(valid.replace('page: modules/mail', 'page: /fr/modules/mail'), 'chemin interne');
	refuse(valid.replace('page: modules/mail', 'page: modules/mail, url: https://example.org/'), 'une seule destination');
});

test('hero avec panneau : données traduites et références contrôlées', () => {
	const valid = VALIDE + 'liens:\n  guide: { page: modules/mail }\nhero:\n  disposition: panneau\n  panneau:\n    titre: { fr: Informations }\n    elements:\n      - titre: { fr: Consulter le guide }\n        lien: guide\n';
	const client = loadClient('exemple', dossier({ exemple: valid }));
	assert.equal(client.hero.panneau.elements[0].lien, 'guide');
	refuse(valid.replace('lien: guide', 'lien: absent'), 'lien déclaré attendu');
	refuse(VALIDE + 'hero:\n  disposition: panneau\n', 'requis pour la disposition panneau');
});

test('hero : plusieurs liens traduits dans une rubrique du panneau', () => {
	const valid = VALIDE + 'liens:\n  guide: { page: modules/mail }\n  accueil: { page: modules/chat }\nhero:\n  disposition: panneau\n  panneau:\n    titre: { fr: Informations }\n    elements:\n      - titre: { fr: Ressources, en: Resources }\n        liens:\n          - { titre: { fr: Guide, en: Guide }, lien: guide }\n          - { titre: { fr: Accueil, en: Home }, lien: accueil }\n';
	const group = loadClient('exemple', dossier({ exemple: valid })).hero.panneau.elements[0];
	assert.equal(group.liens.length, 2);
	assert.equal(group.liens[1].titre.en, 'Home');
	refuse(valid.replace('lien: accueil', 'lien: absent'), 'titre et lien déclaré attendus');
});

test('navigation client : masquage, ordre explicite et liste vide', () => {
	const valid = VALIDE + 'liens:\n  guide: { page: modules/mail }\nnavigation:\n  masquer: [why]\n  header:\n    - cle: mySpace\n    - titre: { fr: Guide, en: Guide }\n      lien: guide\n';
	const nav = loadClient('exemple', dossier({ exemple: valid })).navigation;
	assert.deepEqual(nav.masquer, ['why']);
	assert.equal(nav.header[1].lien, 'guide');
	assert.deepEqual(loadClient('exemple', dossier({ exemple: VALIDE + 'navigation:\n  header: []\n' })).navigation.header, []);
	refuse(valid.replace('masquer: [why]', 'masquer: [inconnu]'), 'rubriques connues');
	refuse(valid.replace('lien: guide', 'lien: absent'), 'lien déclaré attendu');
	refuse(valid.replace('cle: mySpace', 'cle: inconnu'), 'rubrique connue');
});

test('menu latéral commun : exclusion de rubriques connues', () => {
	const valid = VALIDE + 'navigation:\n  lateral_masquer: [guides, technologies]\n';
	assert.deepEqual(loadClient('exemple', dossier({ exemple: valid })).navigation.lateral_masquer, ['guides', 'technologies']);
	refuse(valid.replace('technologies', 'inconnu'), 'liste de rubriques connues attendue');
	refuse(valid + '  lateral: []\n', 'réservé au menu commun');
});

test('exclusion des pages du client selon rubrique ou module', () => {
	const client = { modules: ['mail', 'office'], navigation: { lateral_masquer: ['technologies'] } };
	assert.equal(excludedFromClient({ id: 'fr/technologie/architecture', data: {} }, client), true);
	assert.equal(excludedFromClient({ id: 'en/modules/contacts', data: {} }, client), true);
	assert.equal(excludedFromClient({ id: 'fr/modules/bureautique/coediter', data: {} }, client), false);
	assert.equal(excludedFromClient({ id: 'fr/faq', data: {} }, client), false);
});

test('les exclusions appartiennent à chaque configuration client', () => {
	const dir = dossier({
		premier: VALIDE + 'navigation:\n  lateral_masquer: [guides]\n',
		second: VALIDE + 'navigation:\n  lateral_masquer: [securite]\n',
		'sans-exclusion': VALIDE,
	});
	const premier = loadClient('premier', dir);
	const second = loadClient('second', dir);
	const sansExclusion = loadClient('sans-exclusion', dir);
	const guide = { id: 'fr/guides/premiers-pas', data: {} };
	const securite = { id: 'fr/securite/donnees', data: {} };
	assert.equal(excludedFromClient(guide, premier), true);
	assert.equal(excludedFromClient(securite, premier), false);
	assert.equal(excludedFromClient(guide, second), false);
	assert.equal(excludedFromClient(securite, second), true);
	assert.equal(excludedFromClient(guide, sansExclusion), false);
	assert.equal(excludedFromClient(securite, sansExclusion), false);
});

test('composition de l’accueil : ordre, désactivation et validation', () => {
	const valid = VALIDE + 'liens:\n  guide: { page: modules/mail }\npage_accueil:\n  blocs:\n    - id: parcours\n      type: cartes-editoriales\n      titre: { fr: Parcours }\n      elements:\n        - titre: { fr: Guide }\n          lien: guide\n    - id: etape\n      type: etapes\n      actif: false\n      titre: { fr: Étapes }\n';
	const home = loadClient('exemple', dossier({ exemple: valid })).page_accueil;
	assert.deepEqual(home.blocs.map((block) => block.id), ['parcours', 'etape']);
	assert.equal(home.blocs[1].actif, false);
	assert.deepEqual(loadClient('exemple', dossier({ exemple: VALIDE + 'page_accueil:\n  blocs: []\n' })).page_accueil.blocs, []);
	refuse(valid.replace('id: etape', 'id: parcours'), 'identifiant unique');
	refuse(valid.replace('type: etapes', 'type: inconnu'), 'type de bloc inconnu');
	refuse(valid.replace('lien: guide', 'lien: absent'), 'lien déclaré attendu');
});

test('pied de page et bouton flottant : liens et options explicites', () => {
	const valid = VALIDE + 'liens:\n  guide: { page: modules/mail }\nfooter:\n  colonnes:\n    - titre: { fr: Ressources }\n      liens:\n        - titre: { fr: Guide }\n          lien: guide\nbouton_flottant:\n  titre: { fr: Guide }\n  lien: guide\n  position: bas-gauche\n  mobile: false\n';
	const client = loadClient('exemple', dossier({ exemple: valid }));
	assert.equal(client.footer.colonnes[0].liens[0].lien, 'guide');
	assert.equal(client.bouton_flottant.position, 'bas-gauche');
	assert.equal(client.bouton_flottant.mobile, false);
	assert.deepEqual(loadClient('exemple', dossier({ exemple: VALIDE + 'footer: {}\n' })).footer, {});
	assert.deepEqual(loadClient('exemple', dossier({ exemple: VALIDE + 'footer:\n  colonnes: []\n' })).footer.colonnes, []);
	assert.equal(loadClient('exemple', dossier({ exemple: VALIDE + 'bouton_flottant:\n  actif: false\n' })).bouton_flottant.actif, false);
	refuse(valid.replace('position: bas-gauche', 'position: haut'), 'bouton_flottant.position');
	refuse(valid.replaceAll('lien: guide', 'lien: absent'), 'lien déclaré attendu');
});

test('pied de page : identité, couleurs et lien légal sont validés', () => {
	const yaml = VALIDE + 'liens:\n  mentions: { url: https://example.com/mentions }\nfooter:\n  logo: aucun\n  nom: { fr: Mon organisation }\n  description: { fr: Documentation }\n  copyright: { fr: Droits réservés }\n  couleur_fond: "#102249"\n  couleur_titres: "#ffffff"\n  couleur_texte: "#eeeeee"\n  couleur_liens: "#ffffff"\n  mentions_legales: mentions\n';
	const footer = loadClient('exemple', dossier({ exemple: yaml })).footer;
	assert.equal(footer.nom.fr, 'Mon organisation');
	assert.equal(footer.couleur_fond, '#102249');
	assert.equal(footer.mentions_legales, 'mentions');
	refuse(yaml.replace('#102249', 'red'), 'footer.couleur_fond');
	refuse(yaml.replace('mentions_legales: mentions', 'mentions_legales: absent'), 'footer.mentions_legales');
	refuse(yaml.replace('logo: aucun', 'logo: client'), 'footer.logo');
});

test('bouton flottant : options graphiques et ouverture sont validées', () => {
	const yaml = VALIDE + 'liens:\n  guide: { page: modules/mail }\nbouton_flottant:\n  titre: { fr: Guide }\n  lien: guide\n  icone: info\n  couleur_fond: "#102249"\n  couleur_texte: "#ffffff"\n  taille: grand\n  forme: arrondi\n  ordinateur: false\n  nouvel_onglet: true\n';
	const button = loadClient('exemple', dossier({ exemple: yaml })).bouton_flottant;
	assert.equal(button.icone, 'info');
	assert.equal(button.ordinateur, false);
	assert.equal(button.nouvel_onglet, true);
	refuse(yaml.replace('icone: info', 'icone: inconnue'), 'bouton_flottant.icone');
	refuse(yaml.replace('#102249', 'red'), 'bouton_flottant.couleur_fond');
});

test('exemples YAML du footer : compatibles avec le chargeur client', async () => {
	const examples = await import('../dev/footer-examples.mjs');
	for (const example of Object.values(examples)) {
		const client = loadClient('exemple', dossier({ exemple: `${VALIDE}${example}\n` }));
		assert.ok(client.footer);
	}
});

test('exemples YAML du menu latéral : compatibles avec le chargeur client', async () => {
	const examples = await import('../dev/sidebar-examples.mjs');
	for (const example of Object.values(examples)) {
		const client = loadClient('exemple', dossier({ exemple: `${VALIDE}${example}\n` }));
		assert.ok(client.navigation);
	}
});

test('exemples YAML du bouton flottant : compatibles avec le chargeur client', async () => {
	const examples = await import('../dev/floating-examples.mjs');
	for (const example of Object.values(examples)) {
		const client = loadClient('exemple', dossier({ exemple: `${VALIDE}${example}\n` }));
		assert.ok(client.bouton_flottant);
	}
});

test('exemples YAML de la navbar : compatibles avec le chargeur client', async () => {
	const examples = await import('../dev/navbar-examples.mjs');
	for (const example of Object.values(examples)) {
		const client = loadClient('exemple', dossier({ exemple: `${VALIDE}${example}\n` }));
		assert.ok(client.navigation);
	}
});

test('exemples YAML du hero : compatibles avec le chargeur client', async () => {
	const examples = await import('../dev/hero-examples.mjs');
	for (const example of Object.values(examples)) {
		const dir = dossier({ exemple: `${VALIDE}${example}\n` });
		mkdirSync(join(dir, 'exemple', 'media'));
		writeFileSync(join(dir, 'exemple', 'media', 'guide.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
		assert.ok(loadClient('exemple', dir).hero);
	}
});

test('exemples YAML des blocs : chaque variante est acceptée par le chargeur client', async () => {
	const { topics } = await import('../dev/block-examples.mjs');
	for (const topic of Object.values(topics)) {
		for (const variant of topic.variants) {
			for (const example of [variant.minimal, variant.complet]) {
				const dir = dossier({ exemple: `${VALIDE}${example}\n` });
				mkdirSync(join(dir, 'exemple', 'media'));
				writeFileSync(join(dir, 'exemple', 'media', 'guide.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
				assert.equal(loadClient('exemple', dir).page_accueil.blocs[0].type, variant.type);
			}
		}
	}
});

test('composition : placement et désactivation explicites du hero', () => {
	const yaml = VALIDE + 'page_accueil:\n  blocs:\n    - id: avant\n      type: etapes\n      titre: { fr: Étapes }\n    - id: banniere\n      type: hero\n      actif: false\n';
	const blocks = loadClient('exemple', dossier({ exemple: yaml })).page_accueil.blocs;
	assert.deepEqual(blocks.map((block) => block.type), ['etapes', 'hero']);
	assert.equal(blocks[1].actif, false);
	refuse(yaml + '    - id: second\n      type: hero\n', 'un seul hero');
});

test('cartes avec icônes : icône et libellé de lien traduisible', () => {
	const yaml = VALIDE + 'liens:\n  guide: { page: modules/mail }\npage_accueil:\n  blocs:\n    - id: liens\n      type: cartes-icones\n      titre: { fr: Ressources }\n      elements:\n        - titre: { fr: Guide }\n          icone: info\n          lien: guide\n          libelle_lien: { fr: Consulter }\n';
	const block = loadClient('exemple', dossier({ exemple: yaml })).page_accueil.blocs[0];
	assert.equal(block.type, 'cartes-icones');
	assert.equal(block.elements[0].icone, 'info');
	assert.equal(block.elements[0].libelle_lien.fr, 'Consulter');
	refuse(yaml.replace('icone: info', 'icone: inconnue'), 'icone');
});

test('menu latéral : ordre, rubriques imbriquées et éléments masqués', () => {
	const yaml = VALIDE + 'liens:\n  guide: { page: modules/mail }\nnavigation:\n  lateral:\n    - titre: { fr: Modules }\n      elements:\n        - titre: { fr: Mail }\n          lien: guide\n          icone: info\n        - titre: { fr: Masqué }\n          lien: guide\n          actif: false\n';
	const nav = loadClient('exemple', dossier({ exemple: yaml })).navigation;
	assert.equal(nav.lateral[0].elements[0].lien, 'guide');
	assert.equal(nav.lateral[0].elements[1].actif, false);
	assert.deepEqual(loadClient('exemple', dossier({ exemple: VALIDE + 'navigation:\n  lateral: []\n' })).navigation.lateral, []);
	refuse(yaml.replace('lien: guide', 'lien: absent'), 'lien déclaré attendu');
	refuse(yaml.replace('icone: info', 'icone: inconnue'), 'icone');
});

test('hero avec illustration : chemin local et texte alternatif requis', () => {
	const yaml = VALIDE + 'hero:\n  disposition: illustration\n  image:\n    fichier: media/guide.svg\n    texte_alternatif: { fr: Exemple de guide }\n    position: gauche\n';
	const dir = dossier({ exemple: yaml });
	mkdirSync(join(dir, 'exemple', 'media'));
	writeFileSync(join(dir, 'exemple', 'media', 'guide.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
	assert.equal(loadClient('exemple', dir).hero.image.position, 'gauche');
	refuse(yaml, 'hero.image.fichier');
	refuse(VALIDE + 'hero:\n  disposition: illustration\n', 'hero.image');
});

test('images des blocs : seuls les fichiers du client peuvent être utilisés', () => {
	const yaml = VALIDE + 'page_accueil:\n  blocs:\n    - id: exemple\n      type: texte-image\n      titre: { fr: Exemple }\n      image:\n        fichier: media/guide.svg\n        texte_alternatif: { fr: Guide }\n';
	const dir = dossier({ exemple: yaml });
	mkdirSync(join(dir, 'exemple', 'media'));
	writeFileSync(join(dir, 'exemple', 'media', 'guide.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
	assert.equal(loadClient('exemple', dir).page_accueil.blocs[0].image.fichier, 'media/guide.svg');
	refuse(yaml.replace('media/guide.svg', '../guide.svg'), 'image.fichier');
});

test('bloc multimédia : références et lien de vidéothèque validés', () => {
	const yaml = VALIDE + 'liens:\n  videos: { page: videos }\npage_accueil:\n  blocs:\n    - id: videos\n      type: multimedia\n      titre: { fr: Vidéos }\n      videos: ["modules/mail#0"]\n      lien_bibliotheque: videos\n';
	const block = loadClient('exemple', dossier({ exemple: yaml })).page_accueil.blocs[0];
	assert.deepEqual(block.videos, ['modules/mail#0']);
	refuse(yaml.replace('modules/mail#0', 'https://example.com'), 'videos');
	refuse(yaml.replace('lien_bibliotheque: videos', 'lien_bibliotheque: absent'), 'lien déclaré attendu');
});

test('hero : contenus, modules, couleurs et recherches fréquentes', () => {
	const yaml = VALIDE + 'hero:\n  badge: { fr: Bienvenue }\n  sous_titre: { fr: Vos ressources }\n  modules: [drive, mail]\n  colonnes_modules: 2\n  couleur_fond: "#102249"\n  recherches_frequentes:\n    - { fr: Partager un document }\n';
	const hero = loadClient('exemple', dossier({ exemple: yaml })).hero;
	assert.deepEqual(hero.modules, ['drive', 'mail']);
	assert.equal(hero.recherches_frequentes[0].fr, 'Partager un document');
	refuse(yaml.replace('modules: [drive, mail]', 'modules: [chat]'), 'hero.modules');
	refuse(yaml.replace('#102249', 'red'), 'hero.couleur_fond');
	refuse(yaml.replace('colonnes_modules: 2', 'colonnes_modules: 8'), 'hero.colonnes_modules');
});

test('couleurs des blocs et des éléments : valeurs indépendantes validées', () => {
	const yaml = VALIDE + 'page_accueil:\n  blocs:\n    - id: ressources\n      type: cartes-editoriales\n      titre: { fr: Ressources }\n      couleur_fond: "#eeeeee"\n      elements:\n        - titre: { fr: Carte }\n          couleur_fond: "#102249"\n          couleur_titre: "#ffffff"\n';
	const block = loadClient('exemple', dossier({ exemple: yaml })).page_accueil.blocs[0];
	assert.equal(block.couleur_fond, '#eeeeee');
	assert.equal(block.elements[0].couleur_fond, '#102249');
	refuse(yaml.replace('#ffffff', 'white'), 'couleur_titre');
});

test('navbar : couleurs et lien présenté comme bouton', () => {
	const yaml = VALIDE + 'liens:\n  guide: { page: modules/mail }\nnavigation:\n  couleur_fond: "#102249"\n  couleur_liens: "#ffffff"\n  header:\n    - titre: { fr: Guide }\n      lien: guide\n      bouton: true\n';
	const nav = loadClient('exemple', dossier({ exemple: yaml })).navigation;
	assert.equal(nav.header[0].bouton, true);
	assert.equal(nav.couleur_fond, '#102249');
	refuse(yaml.replace('bouton: true', 'bouton: oui'), 'bouton');
	refuse(yaml.replace('#ffffff', 'white'), 'couleur_liens');
});

function refuse(yml, message, files = {}) {
	const dir = dossier({ exemple: { 'client.yml': yml, ...files } });
	assert.throws(
		() => loadClient('exemple', dir),
		(error) => error.message.includes('exemple/client.yml') && error.message.includes(message),
		message
	);
}

test('loadClient refuse une configuration invalide en nommant le champ', () => {
	refuse(VALIDE + 'couleur: rouge\n', 'champ inconnu « couleur »');
	refuse(VALIDE.replace('[mail, drive]', '[mail, tableur]'), 'module inconnu « tableur »');
	refuse(VALIDE.replace('[mail, drive]', '[]'), '« modules »');
	refuse(VALIDE.replace('groupe: exemple\n', ''), '« groupe » manquant');
	refuse(VALIDE.replace('groupe: exemple', 'groupe: un groupe'), '« groupe »');
	refuse(VALIDE.replace('groupe: exemple', "groupe: 'a\"b'"), '« groupe »');
	refuse(VALIDE.replace('groupe: exemple', 'groupe: a;b'), '« groupe »');
	refuse(VALIDE + 'logo: logo.svg\n', 'fichier logo.svg absent');
	refuse(VALIDE + 'logo: marque.svg\n', '« logo »');
	refuse(VALIDE + 'instance:\n  agenda: https://agenda.exemple.example\n', '« instance.agenda » : module non souscrit');
	refuse(VALIDE + 'instance:\n  mail: http://mail.exemple.example\n', '« instance.mail » : adresse https');
	refuse(VALIDE.replace('nom: { fr: Exemple, en: Example }', 'nom: { en: Example }'), '« nom »');
	refuse(VALIDE + 'accueil:\n  de: Willkommen.\n', '« accueil.de » : langue inconnue');
	refuse(VALIDE + 'partenaire: deployer/ecs\n', '« partenaire »');
	refuse(VALIDE + 'partenaire: [/fr/deployer/ecs/]\n', '« partenaire »');
});

test('loadClient lit les pages publiques qui citent le client comme partenaire', () => {
	const dir = dossier({ exemple: VALIDE + 'partenaire: [deployer/ecs]\n' });
	assert.deepEqual(loadClient('exemple', dir).partenaire, ['deployer/ecs']);
});

test('citeCommePartenaire : le nom est permis sur ces pages, dans chaque langue, et dans l’index de recherche', () => {
	const client = { partenaire: ['deployer/ecs'] };
	assert.equal(citeCommePartenaire(client, 'fr/deployer/ecs/index.html'), true);
	assert.equal(citeCommePartenaire(client, 'en/deployer/ecs/index.html'), true);
	assert.equal(citeCommePartenaire(client, 'pagefind/fragment/fr_5b9b8da.pf_fragment'), true);
	assert.equal(citeCommePartenaire(client, 'fr/modules/mail/index.html'), false);
	assert.equal(citeCommePartenaire(client, 'fr/deployer/ecs/autre/index.html'), false);
	assert.equal(citeCommePartenaire(client, '_astro/page.js'), false);
	assert.equal(citeCommePartenaire({ partenaire: [] }, 'pagefind/fragment/fr_5b9b8da.pf_fragment'), false);
});

test('loadClient : YAML mal formé, erreur qui nomme le fichier', () => {
	const dir = dossier({ casse: 'nom: [fr\ngroupe: : :\n' });
	assert.throws(() => loadClient('casse', dir), (error) => error.message.includes('casse') && error.message.includes('client.yml') && error.message.includes('syntaxe YAML'));
});

test('loadClient refuse un identifiant invalide ou réservé', () => {
	for (const id of ['fr', 'en', 'oauth2', 'pagefind', 'Exemple', 'ex_emple']) {
		const dir = dossier({ [id]: VALIDE });
		assert.throws(() => loadClient(id, dir), /identifiant de client/, id);
	}
});

test('loadClients refuse deux clients sur le même groupe', () => {
	const dir = dossier({ alpha: VALIDE, zeta: VALIDE });
	assert.throws(() => loadClients(dir), /zeta\/client\.yml.*déjà le groupe de alpha/);
});

test('les espaces du dépôt sont valides', () => {
	assert.deepEqual(loadClients().map((client) => client.id), ['docaposte', 'mauritius-telecom', 'rescue-ministere-test']);
});

test('clientPageId range les pages réservées sous <langue>/mon-espace/', () => {
	assert.equal(clientPageId('fr/index.mdx'), 'fr/mon-espace');
	assert.equal(clientPageId('en/support.md'), 'en/mon-espace/support');
	assert.equal(clientPageId('fr/Procédures/index.mdx'), 'fr/mon-espace/procédures');
	assert.throws(() => clientPageId('support.mdx'), /sous une langue/);
});

test('isClientPageId reconnaît les pages réservées', () => {
	assert.equal(isClientPageId('fr/mon-espace'), true);
	assert.equal(isClientPageId('en/mon-espace/support'), true);
	assert.equal(isClientPageId('fr/modules/mail'), false);
	assert.equal(isClientPageId('fr/mon-espace-x'), false);
});

test('inClientModules : pages sans module gardées, modules non souscrits écartés', () => {
	const client = { modules: ['mail', 'chat'] };
	assert.equal(inClientModules(undefined, client), true);
	assert.equal(inClientModules('mail', client), true);
	assert.equal(inClientModules('drive', client), false);
	assert.equal(inClientModules('bureautique', { modules: ['office'] }), true);
	assert.equal(inClientModules('bureautique', { modules: ['mail'] }), false);
});

test('recherches fréquentes : liens et couleurs validés, ancien format conservé', () => {
 const yaml = VALIDE + `liens:\n  guide: { page: modules/mail }\nhero:\n  recherche: false\n  recherches_frequentes:\n    actif: true\n    titre: { fr: Accès rapides }\n    couleur_fond: '#203354'\n    elements:\n      - titre: { fr: Lire le guide }\n        lien: guide\n`;
 const hero = loadClient('exemple', dossier({ exemple: yaml })).hero;
 assert.equal(hero.recherches_frequentes.elements[0].lien, 'guide');
 assert.equal(hero.recherches_frequentes.couleur_fond, '#203354');
 refuse(yaml.replace('lien: guide', 'lien: inconnu'), 'hero.recherches_frequentes.elements.0.lien');
 refuse(yaml.replace('#203354', 'red'), 'hero.recherches_frequentes.couleur_fond');
 const disabled = VALIDE + 'hero:\n  recherches_frequentes: { actif: false }\n';
 assert.equal(loadClient('exemple', dossier({ exemple: disabled })).hero.recherches_frequentes.actif, false);
});

test('les blocs et le hero valident leurs boutons et leurs couleurs', () => {
 const yaml = VALIDE + `liens:\n  guide: { page: modules/mail }\nhero:\n  couleur_bouton_fond: '#102249'\n  couleur_bouton_texte: '#ffffff'\n  boutons:\n    - titre: { fr: Guide, en: Guide }\n      lien: guide\npage_accueil:\n  blocs:\n    - id: ressources\n      type: cartes-editoriales\n      titre: { fr: Ressources }\n      couleur_bouton_fond: '#102249'\n      couleur_bouton_texte: '#ffffff'\n      boutons:\n        - titre: { fr: Ouvrir, en: Open }\n          lien: guide\n        - titre: { fr: Lire, en: Read }\n          lien: guide\n`;
 const client = loadClient('exemple', dossier({ exemple: yaml }));
 assert.equal(client.hero.couleur_bouton_fond, '#102249');
 assert.equal(client.page_accueil.blocs[0].boutons.length, 2);
 assert.equal(client.page_accueil.blocs[0].boutons[1].titre.en, 'Read');
 refuse(yaml.replace('couleur_bouton_texte: \'#ffffff\'', "couleur_bouton_texte: 'blanc'"), 'hero.couleur_bouton_texte');
 refuse(yaml.replace('lien: guide\n        - titre', 'lien: absent\n        - titre'), 'page_accueil.blocs.0.boutons.0.lien');
});

test('les couleurs du menu latéral sont facultatives et validées', () => {
 const yaml = VALIDE + "navigation:\n  couleur_lateral_fond: '#ffffff'\n  couleur_lateral_texte: '#102249'\n";
 const config = loadClient('exemple', dossier({ exemple: yaml }));
 assert.equal(config.navigation.couleur_lateral_fond, '#ffffff');
 assert.equal(config.navigation.couleur_lateral_texte, '#102249');
 refuse(yaml.replace('#102249', 'bleu'), 'navigation.couleur_lateral_texte');
});

test('les flèches des boutons et la fenêtre flottante sont configurables', () => {
 const yaml = VALIDE + `liens:
  aide: { url: 'https://example.com' }
hero:
  boutons:
    - titre: { fr: Guide }
      lien: aide
      fleche: true
bouton_flottant:
  titre: { fr: Assistance }
  mode: fenetre
  fenetre:
    titre: { fr: Contact }
    liens:
      - titre: { fr: Aide }
        lien: aide
`;
 const client = loadClient('exemple', dossier({ exemple: yaml }));
 assert.equal(client.hero.boutons[0].fleche, true);
 assert.equal(client.bouton_flottant.fenetre.liens[0].lien, 'aide');
 refuse(yaml.replace('fleche: true', 'fleche: oui'), 'fleche');
 refuse(yaml.replace('lien: aide\n', 'lien: absent\n'), 'lien');
});

test('la fenêtre flottante valide ses couleurs et les libellés de contacts', () => {
 const yaml = VALIDE + `liens:
  aide: { url: 'mailto:support@example.com' }
bouton_flottant:
  titre: { fr: Assistance }
  mode: fenetre
  fenetre:
    titre: { fr: Contact }
    couleur_fond: '#ffffff'
    couleur_texte: '#102249'
    couleur_liens: '#a41030'
    liens:
      - label: { fr: E-mail }
        titre: { fr: support@example.com }
        lien: aide
`;
 const panel = loadClient('exemple', dossier({ exemple: yaml })).bouton_flottant.fenetre;
 assert.equal(panel.couleur_fond, '#ffffff');
 assert.equal(panel.liens[0].label.fr, 'E-mail');
 refuse(yaml.replace('#a41030', 'rouge'), 'bouton_flottant.fenetre.couleur_liens');
});

test('les cartes acceptent une icône de module existant', () => {
 const yaml = VALIDE + `page_accueil:
  blocs:
    - id: outils
      type: cartes-icones
      titre: { fr: Outils }
      elements:
        - titre: { fr: Agenda }
          module: agenda
`;
 assert.equal(loadClient('exemple', dossier({ exemple: yaml })).page_accueil.blocs[0].elements[0].module, 'agenda');
 refuse(yaml.replace('module: agenda', 'module: inconnu'), 'module inconnu');
 refuse(yaml.replace('module: agenda', 'module: agenda\n          icone: info'), 'choisissez un module ou une icône');
});

test('les cartes éditoriales acceptent les modules automatiques et les cartes cliquables', () => {
	const yaml = VALIDE + 'page_accueil:\n  blocs:\n    - id: besoins\n      type: cartes-editoriales\n      titre: { fr: Modules }\n      modules_automatiques: true\n      cartes_cliquables: true\n';
	const block = loadClient('exemple', dossier({ exemple: yaml })).page_accueil.blocs[0];
	assert.equal(block.modules_automatiques, true);
	assert.equal(block.cartes_cliquables, true);
	const icons = loadClient('exemple', dossier({ exemple: yaml.replace('cartes-editoriales', 'cartes-icones') + '      position_icone: cote\n' })).page_accueil.blocs[0];
	assert.equal(icons.position_icone, 'cote');
	assert.equal(icons.cartes_cliquables, true);
	refuse(yaml.replace('modules_automatiques: true', 'modules_automatiques: oui'), 'modules_automatiques');
	refuse(yaml.replace('cartes-editoriales', 'etapes'), 'modules_automatiques');
});

test('les cartes automatiques acceptent cinq colonnes et un texte personnalisé partiel', () => {
	const yaml = VALIDE + 'page_accueil:\n  blocs:\n    - id: besoins\n      type: cartes-editoriales\n      titre: { fr: Modules }\n      colonnes: 5\n      modules_automatiques: true\n      elements:\n        - module: mail\n          description: { fr: Texte personnalisé }\n';
	const block = loadClient('exemple', dossier({ exemple: yaml })).page_accueil.blocs[0];
	assert.equal(block.colonnes, 5);
	assert.equal(block.elements[0].titre.fr, 'Mail');
	assert.equal(block.elements[0].description.fr, 'Texte personnalisé');
	refuse(yaml.replace('colonnes: 5', 'colonnes: 6'), 'colonnes');
});

test('bloc image : dimensions, lien et traductions sont validés', () => {
	const dir = dossier({ exemple: VALIDE + 'liens:\n  guide: { page: modules/mail }\npage_accueil:\n  blocs:\n    - id: image\n      type: image\n      image:\n        fichier: media/schema.svg\n        texte_alternatif: { fr: Schéma, en: Diagram }\n      affichage: pleine-largeur\n      largeur: 100%\n      hauteur: auto\n      ratio: "16:9"\n      lien: guide\n      legende: { fr: Une légende, en: A caption }\n' });
	mkdirSync(join(dir, 'exemple', 'media'));
	writeFileSync(join(dir, 'exemple', 'media', 'schema.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
	const yamlPath = join(dir, 'exemple', 'client.yml');
	const valid = VALIDE + 'liens:\n  guide: { page: modules/mail }\npage_accueil:\n  blocs:\n    - id: image\n      type: image\n      image:\n        fichier: media/schema.svg\n        texte_alternatif: { fr: Schéma, en: Diagram }\n      affichage: pleine-largeur\n      largeur: 100%\n      hauteur: auto\n      ratio: "16:9"\n      lien: guide\n      legende: { fr: Une légende, en: A caption }\n';
	const block = loadClient('exemple', dir).page_accueil.blocs[0];
	assert.equal(block.image.texte_alternatif.en, 'Diagram');
	assert.equal(block.largeur, '100%');
	writeFileSync(yamlPath, valid.replace('hauteur: auto', 'hauteur: auto\n      bordure: fine\n      ombre: discrete\n      arrondi: 0'));
	const withStyle = loadClient('exemple', dir).page_accueil.blocs[0];
	assert.equal(withStyle.bordure, 'fine');
	assert.equal(withStyle.ombre, 'discrete');
	assert.equal(withStyle.arrondi, '0');
	for (const [from, to, expected] of [['largeur: 100%', 'largeur: "calc(1px)"', 'largeur'], ['ratio: "16:9"', 'ratio: "0:9"', 'ratio'], ['lien: guide', 'lien: absent', 'lien'], ['affichage: pleine-largeur', 'affichage: autre', 'affichage'], ['affichage: pleine-largeur', 'bordure: autre', 'bordure'], ['affichage: pleine-largeur', 'ombre: autre', 'ombre'], ['media/schema.svg', 'media/absent.svg', 'fichier']]) {
		writeFileSync(yamlPath, valid.replace(from, to));
		assert.throws(() => loadClient('exemple', dir), new RegExp(expected));
	}
});

test('la grille dynamique et les vidéos automatiques sont configurables dans la composition', () => {
	const config = VALIDE + 'page_accueil:\n  blocs:\n    - id: modules\n      type: grille-modules\n      titre: { fr: Vos modules, en: Your modules }\n      colonnes: 4\n    - id: videos\n      type: multimedia\n      titre: { fr: Démonstrations, en: Demonstrations }\n      videos_automatiques: true\n';
	const client = loadClient('exemple', dossier({ exemple: config }));
	assert.equal(client.page_accueil.blocs[0].type, 'grille-modules');
	assert.equal(client.page_accueil.blocs[0].colonnes, 4);
	assert.equal(client.page_accueil.blocs[1].videos_automatiques, true);
	refuse(config.replace('videos_automatiques: true', 'videos_automatiques: true\n      videos: ["modules#0"]'), 'choisissez une liste');
	refuse(config.replace('videos_automatiques: true', 'videos_automatiques: oui'), 'booléen');
});


test('les exemples du catalogue passent le schéma client', () => {
	for (const example of examples) {
		const dir = dossier({ [example.id]: stringify(example.config) });
		mkdirSync(join(dir, example.id, 'media'));
		copyFileSync('src/assets/space.jpg', join(dir, example.id, 'media/twake-space.jpg'));
		const client = loadClient(example.id, dir);
		assert.equal(client.page_accueil.blocs[1].type, 'grille-modules');
		assert.ok(client.page_accueil.blocs.some((block) => block.type === 'multimedia' && block.videos_automatiques));
		assert.equal(client.footer.colonnes[0].titre.fr, 'Base de connaissance');
		assert.equal(client.footer.colonnes[0].liens.length, 4);
		assert.equal(client.footer.colonnes[1].liens[0].lien, 'twake');
		assert.equal(client.liens.twake.url, 'https://twake.ai');
	}
});

test('les compositions des modèles se fusionnent dans un client existant sans perdre les modules', () => {
	for (const example of examples) {
		const composition = parse(stringify(compositionFor(example.config)));
		const existing = { nom: { fr: 'Organisation de test' }, groupe: `recette-${example.id}`, modules: ['mail', 'chat'] };
		const dir = dossier({ [example.id]: stringify({ ...existing, ...composition }) });
		mkdirSync(join(dir, example.id, 'media'));
		copyFileSync('src/assets/space.jpg', join(dir, example.id, 'media/twake-space.jpg'));
		const loaded = loadClient(example.id, dir);
		assert.deepEqual(loaded.modules, ['mail', 'chat']);
		assert.equal(loaded.accueil.fr, example.config.accueil.fr);
		assert.deepEqual(loaded.page_accueil.blocs.map((block) => block.id), example.config.page_accueil.blocs.map((block) => block.id));
		assert.equal(loaded.footer.colonnes[0].titre.en, 'Knowledge base');
	}
});

test('les surtitres de section traduits sont conservés dans les blocs configurables', () => {
	const types = ['cartes-editoriales', 'cartes-icones', 'cartes-images', 'texte-image', 'multimedia', 'etapes', 'deux-colonnes', 'bandeau', 'grille-modules'];
	const blocs = types.map((type, index) => ({ id: `section-${index}`, type, titre: { fr: 'Titre', en: 'Title' }, surtitre: { fr: 'Parcours', en: 'Learning paths' }, ...(type === 'texte-image' ? { image: { fichier: 'media/test.svg', texte_alternatif: { fr: 'Image' } } } : {}), ...(type === 'multimedia' ? { videos_automatiques: true } : {}) }));
	const dir = dossier({ exemple: stringify({ nom: { fr: 'Exemple' }, groupe: 'exemple', modules: ['mail'], page_accueil: { blocs } }) });
	mkdirSync(join(dir, 'exemple', 'media'));
	writeFileSync(join(dir, 'exemple', 'media', 'test.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
	const result = loadClient('exemple', dir);
	assert.equal(result.page_accueil.blocs.length, types.length);
	for (const block of result.page_accueil.blocs) assert.deepEqual(block.surtitre, { fr: 'Parcours', en: 'Learning paths' });
});
