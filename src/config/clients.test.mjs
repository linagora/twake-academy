import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODULES } from '../data/modules.ts';
import { citeCommePartenaire, clientPageId, inClientModules, isClientPageId, listClientIds, loadClient, loadClients } from './clients.mjs';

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

test('listClientIds exclut les espaces de recette même si un marqueur est retiré', () => {
	const dir = dossier({ alpha: VALIDE, recette: { 'client.yml': VALIDE, '.recette-locale': '' }, 'exemple-crise': VALIDE });
	assert.deepEqual(listClientIds(dir), ['alpha']);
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

test('loadClient accepte les cartes personnalisées et refuse les données invalides', () => {
	const yaml = VALIDE + 'cartes_modules:\n  mail:\n    description: { fr: Messagerie, en: Email }\n    ressources:\n      - page: modules/mail/pieces-jointes\n';
	assert.deepEqual(loadClient('exemple', dossier({ exemple: yaml })).cartes_modules, {
		mail: { description: { fr: 'Messagerie', en: 'Email' }, ressources: [{ page: 'modules/mail/pieces-jointes' }] },
	});
	refuse(VALIDE + 'cartes_modules: { chat: {} }\n', 'module non souscrit');
	refuse(VALIDE + 'cartes_modules: { mail: { ressources: [{ page: "https://example.com" }] } }\n', 'ressources');
	refuse(VALIDE + 'cartes_modules: { mail: { description: { en: Email } } }\n', 'description');
	refuse(VALIDE + 'cartes_modules: { mail: { couleur: rouge } }\n', 'inconnu');
});

test('loadClient valide les fichiers facultatifs de la page personnalisée', () => {
	const dir = dossier({ exemple: {
		'client.yml': VALIDE + 'homepage: { fr: accueil.html, css: accueil.css }\n',
		'accueil.html': '<h1>Bonjour {{ client.nom }}</h1>',
		'accueil.css': '.intro { color: red }',
	} });
	assert.deepEqual(loadClient('exemple', dir).homepage, { fr: 'accueil.html', css: 'accueil.css' });
	refuse(VALIDE + 'homepage: { fr: absent.html }\n', 'homepage.fr');
	refuse(VALIDE + 'homepage: { en: accueil.html }\n', 'homepage.fr', { 'accueil.html': '<p>Hi</p>' });
	refuse(VALIDE + 'homepage: { fr: accueil.html }\n', 'homepage.fr', { 'accueil.html': '<script>alert(1)</script>' });
	refuse(VALIDE + 'homepage: { fr: accueil.html }\n', 'homepage.fr', { 'accueil.html': '<img src="media/absente.png" alt="Test">' });
	refuse(VALIDE + 'homepage: { fr: accueil.html, css: accueil.css }\n', 'homepage.css', { 'accueil.html': '<p>Bonjour</p>', 'accueil.css': 'body { color: red }' });
});

test('loadClient valide le logo principal facultatif', () => {
	const valid = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
	const dir = dossier({ exemple: { 'client.yml': VALIDE + 'brandLogo: brand-logo.svg\n', 'brand-logo.svg': valid } });
	assert.equal(loadClient('exemple', dir).brandLogo, 'brand-logo.svg');
	const gradient = '<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs><rect fill="url(#g)"/></svg>';
	assert.equal(loadClient('exemple', dossier({ exemple: { 'client.yml': VALIDE + 'brandLogo: brand-logo.svg\n', 'brand-logo.svg': gradient } })).brandLogo, 'brand-logo.svg');
	refuse(VALIDE + 'brandLogo: brand-logo.svg\n', 'brandLogo', { 'brand-logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://example.com/a)"/></svg>' });
	refuse(VALIDE + 'brandLogo: brand-logo.svg\n', 'brandLogo', { 'brand-logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>' });
	refuse(VALIDE + 'brandLogo: brand-logo.svg\n', 'brandLogo', { 'brand-logo.svg': '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>' });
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
	assert.deepEqual(loadClients().map((client) => client.id), ['docaposte', 'mauritius-telecom']);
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
});
