// Espaces clients : un dossier par client dans clients/<id>/
// (docs/superpowers/specs/2026-11-21-espaces-clients-design.md).
// Le build d'un client ne lit que son dossier ; les autres builds ne lisent que la liste des noms.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { slug as githubSlug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';
import { LOCALES } from './locales.mjs';
import { MODULES } from '../data/modules.ts';
import { SIDEBAR_SECTIONS, isHiddenSidebarPath } from './sidebar-sections.mjs';
import { pageModuleKey, splitId } from '../lib/module-pages.mjs';

export const CLIENTS_DIR = 'clients';

/** Dossier, sous chaque langue, des pages réservées d'un client : `<langue>/mon-espace/…`. */
export const CLIENT_PAGES_DIR = 'mon-espace';

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
/** Préfixes d'URL déjà pris à la racine du domaine des espaces clients. */
const RESERVED_IDS = new Set([...Object.keys(LOCALES), 'oauth2', 'pagefind']);
const FIELDS = new Set(['nom', 'groupe', 'modules', 'logo', 'instance', 'accueil', 'partenaire', 'hero', 'liens', 'navigation', 'page_accueil', 'footer', 'bouton_flottant']);
const MODULE_KEYS = MODULES.map((module) => module.key);

/** Identifiants des clients : sous-dossiers de clients/, triés (les noms en `_` ou `.` sont ignorés). */
export function listClientIds(dir = CLIENTS_DIR) {
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((name) => !/^[._]/.test(name) && statSync(join(dir, name)).isDirectory())
		.sort();
}

/** Lit et valide clients/<id>/client.yml ; échoue avec un message qui nomme le fichier et le champ. */
export function loadClient(id, dir = CLIENTS_DIR) {
	const file = join(dir, id, 'client.yml');
	const fail = (message) => {
		throw new Error(`${file} : ${message}`);
	};
	if (!ID_PATTERN.test(id) || RESERVED_IDS.has(id)) {
		fail(`identifiant de client « ${id} » invalide (minuscules, chiffres et tirets ; ni une langue, ni « oauth2 », ni « pagefind »).`);
	}
	if (!existsSync(file)) fail('fichier introuvable.');
	let data;
	try {
		data = parseYaml(readFileSync(file, 'utf8')) ?? {};
	} catch (error) {
		fail(`syntaxe YAML invalide (${error.message})`);
	}
	if (typeof data !== 'object' || Array.isArray(data)) fail('le fichier doit décrire un objet.');
	for (const key of Object.keys(data)) {
		if (!FIELDS.has(key)) fail(`champ inconnu « ${key} ».`);
	}

	const nom = localized(data.nom, 'nom', fail);
	if (typeof data.groupe !== 'string' || !data.groupe.trim()) fail('champ « groupe » manquant.');
	if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(data.groupe)) {
		fail('champ « groupe » : lettres, chiffres et . _ : @ - seulement (ni espace, ni virgule, ni guillemet).');
	}

	const modules = data.modules === 'tous' ? [...MODULE_KEYS] : data.modules;
	if (!Array.isArray(modules) || modules.length === 0) {
		fail('champ « modules » : liste de clés de module, ou « tous », attendue.');
	}
	for (const key of modules) {
		if (!MODULE_KEYS.includes(key)) fail(`champ « modules » : module inconnu « ${key} » (clés : ${MODULE_KEYS.join(', ')}).`);
	}

	if (data.logo !== undefined) {
		if (data.logo !== 'logo.svg' && data.logo !== 'logo.png') fail('champ « logo » : « logo.svg » ou « logo.png » attendu.');
		if (!existsSync(join(dir, id, data.logo))) fail(`champ « logo » : fichier ${data.logo} absent du dossier.`);
	}

	const instance = data.instance ?? {};
	if (typeof instance !== 'object' || Array.isArray(instance)) fail('champ « instance » : une adresse par clé de module attendue.');
	for (const [key, url] of Object.entries(instance)) {
		if (!modules.includes(key)) fail(`champ « instance.${key} » : module non souscrit.`);
		if (typeof url !== 'string' || !/^https:\/\/\S+$/.test(url)) fail(`champ « instance.${key} » : adresse https attendue.`);
	}

	const accueil = data.accueil === undefined ? undefined : localized(data.accueil, 'accueil', fail);
	const imageClient = (image, field) => {
		if (!image || typeof image !== 'object' || Array.isArray(image) || Object.keys(image).some((key) => !['fichier', 'texte_alternatif', 'position'].includes(key))) fail(`champ « ${field} » : objet image attendu.`);
		if (typeof image.fichier !== 'string' || !/^media\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:png|jpe?g|webp|svg)$/.test(image.fichier) || !existsSync(join(dir, id, image.fichier))) fail(`champ « ${field}.fichier » : image existante dans media/ attendue.`);
		if (image.position !== undefined && !['gauche', 'droite'].includes(image.position)) fail(`champ « ${field}.position » : gauche ou droite attendu.`);
		return { fichier: image.fichier, texte_alternatif: localized(image.texte_alternatif, `${field}.texte_alternatif`, fail), ...(image.position !== undefined ? { position: image.position } : {}) };
	};
	let liens;
	if (data.liens !== undefined) {
		if (!data.liens || typeof data.liens !== 'object' || Array.isArray(data.liens)) fail('champ « liens » : objet attendu.');
		liens = {};
		for (const [id, target] of Object.entries(data.liens)) {
			if (!ID_PATTERN.test(id)) fail(`champ « liens.${id} » : identifiant invalide.`);
			if (!target || typeof target !== 'object' || Array.isArray(target)) fail(`champ « liens.${id} » : objet attendu.`);
			if (Object.keys(target).some((key) => !['url', 'page'].includes(key))) fail(`champ « liens.${id} » : clé inconnue.`);
			if (Object.hasOwn(target, 'url') === Object.hasOwn(target, 'page')) fail(`champ « liens.${id} » : une seule destination est attendue.`);
			if (Object.hasOwn(target, 'page')) {
				if (typeof target.page !== 'string' || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*(?:#[a-z0-9-]+)?$/.test(target.page)) fail(`champ « liens.${id}.page » : chemin interne sans langue attendu.`);
				liens[id] = { page: target.page };
			} else {
				if (typeof target.url !== 'string' || !/^(?:https:\/\/[^\s]+|mailto:[^\s@]+@[^\s@]+|tel:\+?[0-9]+)$/.test(target.url)) fail(`champ « liens.${id}.url » : adresse HTTPS, mailto ou tel attendue.`);
				liens[id] = { url: target.url };
			}
		}
	}
	let hero;
	if (data.hero !== undefined) {
		if (!data.hero || typeof data.hero !== 'object' || Array.isArray(data.hero)) fail('champ « hero » : objet attendu.');
		for (const key of Object.keys(data.hero)) {
			if (!['titre', 'sous_titre', 'badge', 'description', 'recherche', 'recherches_frequentes', 'disposition', 'boutons', 'panneau', 'image', 'modules', 'colonnes_modules', 'couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_bouton_fond', 'couleur_bouton_texte'].includes(key)) fail(`champ inconnu « hero.${key} ».`);
		}
		if (data.hero.recherche !== undefined && typeof data.hero.recherche !== 'boolean') fail('champ « hero.recherche » : booléen attendu.');
		if (data.hero.disposition !== undefined && !['modules', 'centre', 'panneau', 'illustration'].includes(data.hero.disposition)) fail('champ « hero.disposition » : modules, centre, panneau ou illustration attendu.');
		if (data.hero.boutons !== undefined && !Array.isArray(data.hero.boutons)) fail('champ « hero.boutons » : liste attendue.');
		for (const key of ['couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_bouton_fond', 'couleur_bouton_texte']) if (data.hero[key] !== undefined && (typeof data.hero[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(data.hero[key]))) fail(`champ « hero.${key} » : couleur hexadécimale à six chiffres attendue.`);
		if (data.hero.modules !== undefined && (!Array.isArray(data.hero.modules) || data.hero.modules.some((key) => !modules.includes(key)) || new Set(data.hero.modules).size !== data.hero.modules.length)) fail('champ « hero.modules » : liste de modules souscrits sans doublons attendue.');
		if (data.hero.colonnes_modules !== undefined && (!Number.isInteger(data.hero.colonnes_modules) || data.hero.colonnes_modules < 2 || data.hero.colonnes_modules > 6)) fail('champ « hero.colonnes_modules » : entier de 2 à 6 attendu.');
		let recherches;
		const popular = data.hero.recherches_frequentes;
		if (Array.isArray(popular)) recherches = popular.map((item, index) => localized(item, `hero.recherches_frequentes.${index}`, fail));
		else if (popular !== undefined) {
			const field = 'hero.recherches_frequentes';
			const colors = ['couleur_texte', 'couleur_fond', 'couleur_bordure', 'couleur_texte_survol', 'couleur_fond_survol', 'couleur_bordure_survol'];
			if (!popular || typeof popular !== 'object' || Object.keys(popular).some((key) => !['actif', 'titre', 'elements', ...colors].includes(key))) fail(`champ « ${field} » : objet de configuration attendu.`);
			if (popular.actif !== undefined && typeof popular.actif !== 'boolean') fail(`champ « ${field}.actif » : booléen attendu.`);
			for (const key of colors) if (popular[key] !== undefined && (typeof popular[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(popular[key]))) fail(`champ « ${field}.${key} » : couleur hexadécimale attendue.`);
			if (popular.elements !== undefined && !Array.isArray(popular.elements)) fail(`champ « ${field}.elements » : liste attendue.`);
			recherches = { ...(popular.actif !== undefined ? { actif: popular.actif } : {}), ...(popular.titre !== undefined ? { titre: localized(popular.titre, `${field}.titre`, fail) } : {}), ...Object.fromEntries(colors.filter((key) => popular[key] !== undefined).map((key) => [key, popular[key]])), elements: (popular.elements ?? []).map((item, index) => {
				if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['titre', 'lien'].includes(key))) fail(`champ « ${field}.elements.${index} » : titre et lien attendus.`);
				if (typeof item.lien !== 'string' || !Object.hasOwn(liens ?? {}, item.lien)) fail(`champ « ${field}.elements.${index}.lien » : lien déclaré attendu.`);
				return { titre: localized(item.titre, `${field}.elements.${index}.titre`, fail), lien: item.lien };
			}) };
		}
		const boutons = (data.hero.boutons ?? []).map((button, index) => {
			if (!button || typeof button !== 'object' || Array.isArray(button) || Object.keys(button).some((key) => !['titre', 'lien', 'fleche'].includes(key))) fail(`champ « hero.boutons.${index} » : objet titre et lien attendu.`);
			if (typeof button.lien !== 'string' || !Object.hasOwn(liens ?? {}, button.lien)) fail(`champ « hero.boutons.${index}.lien » : lien déclaré attendu.`);
			if (button.fleche !== undefined && typeof button.fleche !== 'boolean') fail(`champ « hero.boutons.${index}.fleche » : booléen attendu.`);
			return { titre: localized(button.titre, `hero.boutons.${index}.titre`, fail), lien: button.lien, ...(button.fleche !== undefined ? { fleche: button.fleche } : {}) };
		});
		let panneau;
		if (data.hero.panneau !== undefined) {
			const panel = data.hero.panneau;
			if (!panel || typeof panel !== 'object' || Array.isArray(panel) || Object.keys(panel).some((key) => !['titre', 'elements', 'position'].includes(key))) fail('champ « hero.panneau » : objet titre et éléments attendu.');
			if (!Array.isArray(panel.elements)) fail('champ « hero.panneau.elements » : liste attendue.');
			if (panel.position !== undefined && !['gauche', 'droite'].includes(panel.position)) fail('champ « hero.panneau.position » : gauche ou droite attendu.');
			panneau = {
				titre: localized(panel.titre, 'hero.panneau.titre', fail),
				...(panel.position !== undefined ? { position: panel.position } : {}),
				elements: panel.elements.map((item, index) => {
					if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['titre', 'texte', 'lien', 'liens'].includes(key))) fail(`champ « hero.panneau.elements.${index} » : objet attendu.`);
					if (item.lien !== undefined && (typeof item.lien !== 'string' || !Object.hasOwn(liens ?? {}, item.lien))) fail(`champ « hero.panneau.elements.${index}.lien » : lien déclaré attendu.`);
					if (item.liens !== undefined && (!Array.isArray(item.liens) || item.lien !== undefined)) fail(`champ « hero.panneau.elements.${index}.liens » : liste attendue sans lien individuel.`);
					const panelLinks = item.liens?.map((link, linkIndex) => { const field = `hero.panneau.elements.${index}.liens.${linkIndex}`; if (!link || typeof link !== 'object' || Array.isArray(link) || Object.keys(link).some((key) => !['titre', 'lien'].includes(key)) || typeof link.lien !== 'string' || !Object.hasOwn(liens ?? {}, link.lien)) fail(`champ « ${field} » : titre et lien déclaré attendus.`); return { titre: localized(link.titre, `${field}.titre`, fail), lien: link.lien }; });
					return { titre: localized(item.titre, `hero.panneau.elements.${index}.titre`, fail), ...(item.texte !== undefined ? { texte: localized(item.texte, `hero.panneau.elements.${index}.texte`, fail) } : {}), ...(item.lien !== undefined ? { lien: item.lien } : {}), ...(panelLinks ? { liens: panelLinks } : {}) };
				}),
			};
		}
		if (data.hero.disposition === 'panneau' && !panneau) fail('champ « hero.panneau » : requis pour la disposition panneau.');
		if (data.hero.disposition === 'illustration' && data.hero.image === undefined) fail('champ « hero.image » : requis pour la disposition illustration.');
		hero = {
			...(data.hero.titre !== undefined ? { titre: localized(data.hero.titre, 'hero.titre', fail) } : {}),
			...(data.hero.sous_titre !== undefined ? { sous_titre: localized(data.hero.sous_titre, 'hero.sous_titre', fail) } : {}),
			...(data.hero.badge !== undefined ? { badge: localized(data.hero.badge, 'hero.badge', fail) } : {}),
			...(data.hero.description !== undefined ? { description: localized(data.hero.description, 'hero.description', fail) } : {}),
			...(data.hero.recherche !== undefined ? { recherche: data.hero.recherche } : {}),
			...(data.hero.disposition !== undefined ? { disposition: data.hero.disposition } : {}),
			...(data.hero.boutons !== undefined ? { boutons } : {}),
			...(panneau ? { panneau } : {}),
			...(data.hero.image !== undefined ? { image: imageClient(data.hero.image, 'hero.image') } : {}),
			...(data.hero.recherches_frequentes !== undefined ? { recherches_frequentes: recherches } : {}),
			...Object.fromEntries(['modules', 'colonnes_modules', 'couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_bouton_fond', 'couleur_bouton_texte'].filter((key) => data.hero[key] !== undefined).map((key) => [key, data.hero[key]])),
		};
	}
	let navigation;
	if (data.navigation !== undefined) {
		const nav = data.navigation;
		if (!nav || typeof nav !== 'object' || Array.isArray(nav) || Object.keys(nav).some((key) => !['masquer', 'header', 'lateral', 'lateral_masquer', 'couleur_fond', 'couleur_liens', 'couleur_lateral_fond', 'couleur_lateral_texte'].includes(key))) fail('champ « navigation » : objet avec masquer, header ou lateral attendu.');
		if (nav.lateral_masquer !== undefined && (!Array.isArray(nav.lateral_masquer) || nav.lateral_masquer.some((key) => !SIDEBAR_SECTIONS.some((section) => section.key === key)))) fail('champ « navigation.lateral_masquer » : liste de rubriques connues attendue.');
		if (nav.lateral !== undefined && nav.lateral_masquer !== undefined) fail('champ « navigation.lateral_masquer » : réservé au menu commun, utilisez actif pour le menu personnalisé.');
		for (const key of ['couleur_fond', 'couleur_liens', 'couleur_lateral_fond', 'couleur_lateral_texte']) if (nav[key] !== undefined && (typeof nav[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(nav[key]))) fail(`champ « navigation.${key} » : couleur hexadécimale à six chiffres attendue.`);
		const known = ['mySpace', 'why', 'features', 'mcp', 'videos', 'guides', 'admin'];
		if (nav.masquer !== undefined && (!Array.isArray(nav.masquer) || nav.masquer.some((key) => !known.includes(key)))) fail('champ « navigation.masquer » : liste de rubriques connues attendue.');
		if (nav.header !== undefined && !Array.isArray(nav.header)) fail('champ « navigation.header » : liste attendue.');
		const header = nav.header?.map((item, index) => {
			const field = `navigation.header.${index}`;
			if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['cle', 'titre', 'lien', 'bouton'].includes(key))) fail(`champ « ${field} » : objet attendu.`);
			if (item.bouton !== undefined && typeof item.bouton !== 'boolean') fail(`champ « ${field}.bouton » : booléen attendu.`);
			if (item.cle !== undefined) {
				if (!known.includes(item.cle) || item.lien !== undefined) fail(`champ « ${field}.cle » : rubrique connue attendue sans lien.`);
				return { cle: item.cle, ...(item.titre !== undefined ? { titre: localized(item.titre, `${field}.titre`, fail) } : {}), ...(item.bouton !== undefined ? { bouton: item.bouton } : {}) };
			}
			if (typeof item.lien !== 'string' || !Object.hasOwn(liens ?? {}, item.lien)) fail(`champ « ${field}.lien » : lien déclaré attendu.`);
			return { titre: localized(item.titre, `${field}.titre`, fail), lien: item.lien, ...(item.bouton !== undefined ? { bouton: item.bouton } : {}) };
		});
		const menuItem = (item, field, depth) => {
			if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['titre', 'lien', 'elements', 'actif', 'icone'].includes(key))) fail(`champ « ${field} » : objet de menu attendu.`);
			if (item.actif !== undefined && typeof item.actif !== 'boolean') fail(`champ « ${field}.actif » : booléen attendu.`);
			if (item.icone !== undefined && !['info', 'external', 'globe', 'shield', 'arrow-right'].includes(item.icone)) fail(`champ « ${field}.icone » : icône inconnue.`);
			if (Object.hasOwn(item, 'lien') === Object.hasOwn(item, 'elements')) fail(`champ « ${field} » : un lien ou une liste d’éléments attendu.`);
			if (item.lien !== undefined && (typeof item.lien !== 'string' || !Object.hasOwn(liens ?? {}, item.lien))) fail(`champ « ${field}.lien » : lien déclaré attendu.`);
			if (item.elements !== undefined && (!Array.isArray(item.elements) || depth >= 2)) fail(`champ « ${field}.elements » : liste attendue, trois niveaux au maximum.`);
			return { titre: localized(item.titre, `${field}.titre`, fail), ...(item.lien !== undefined ? { lien: item.lien } : {}), ...(item.elements !== undefined ? { elements: item.elements.map((child, i) => menuItem(child, `${field}.elements.${i}`, depth + 1)) } : {}), ...(item.icone !== undefined ? { icone: item.icone } : {}), actif: item.actif ?? true };
		};
		if (nav.lateral !== undefined && !Array.isArray(nav.lateral)) fail('champ « navigation.lateral » : liste attendue.');
		const lateral = nav.lateral?.map((item, index) => menuItem(item, `navigation.lateral.${index}`, 0));
		navigation = { ...(nav.masquer !== undefined ? { masquer: [...nav.masquer] } : {}), ...(nav.lateral_masquer !== undefined ? { lateral_masquer: [...nav.lateral_masquer] } : {}), ...(header !== undefined ? { header } : {}), ...(lateral !== undefined ? { lateral } : {}), ...Object.fromEntries(['couleur_fond', 'couleur_liens', 'couleur_lateral_fond', 'couleur_lateral_texte'].filter((key) => nav[key] !== undefined).map((key) => [key, nav[key]])) };
	}
	let page_accueil;
	if (data.page_accueil !== undefined) {
		const home = data.page_accueil;
		if (!home || typeof home !== 'object' || Array.isArray(home) || Object.keys(home).some((key) => key !== 'blocs')) fail('champ « page_accueil » : objet avec blocs attendu.');
		if (home.blocs !== undefined && !Array.isArray(home.blocs)) fail('champ « page_accueil.blocs » : liste attendue.');
		const ids = new Set();
		let hasHero = false;
		const blocs = (home.blocs ?? []).map((block, index) => {
			const field = `page_accueil.blocs.${index}`;
			if (!block || typeof block !== 'object' || Array.isArray(block) || Object.keys(block).some((key) => !['id', 'type', 'actif', 'titre', 'surtitre', 'description', 'colonnes', 'elements', 'image', 'videos', 'lien_bibliotheque', 'couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_liens', 'couleur_bouton_fond', 'couleur_bouton_texte', 'boutons', 'modules_automatiques', 'cartes_cliquables', 'position_icone', 'affichage', 'largeur', 'largeur_max', 'hauteur', 'hauteur_max', 'ajustement', 'position_image', 'alignement', 'ratio', 'espacement_haut', 'espacement_bas', 'arrondi', 'lien', 'legende', 'bordure', 'ombre', 'videos_automatiques'].includes(key))) fail(`champ « ${field} » : objet de bloc attendu.`);
			if (typeof block.id !== 'string' || !ID_PATTERN.test(block.id) || ids.has(block.id)) fail(`champ « ${field}.id » : identifiant unique attendu.`);
			ids.add(block.id);
			if (!['hero', 'cartes-editoriales', 'cartes-icones', 'cartes-images', 'texte-image', 'multimedia', 'etapes', 'deux-colonnes', 'bandeau', 'image', 'grille-modules'].includes(block.type)) fail(`champ « ${field}.type » : type de bloc inconnu.`);
			if (block.actif !== undefined && typeof block.actif !== 'boolean') fail(`champ « ${field}.actif » : booléen attendu.`);
			if (block.type === 'hero') {
				if (hasHero) fail(`champ « ${field}.type » : un seul hero est autorisé.`);
				if (Object.keys(block).some((key) => !['id', 'type', 'actif'].includes(key))) fail(`champ « ${field} » : configurez le contenu du hero dans la section hero.`);
				hasHero = true;
				return { id: block.id, type: 'hero', actif: block.actif ?? true };
			}
			if (block.type === 'image') {
				const allowed = ['id', 'type', 'actif', 'image', 'affichage', 'largeur', 'largeur_max', 'hauteur', 'hauteur_max', 'ajustement', 'position_image', 'alignement', 'ratio', 'couleur_fond', 'espacement_haut', 'espacement_bas', 'arrondi', 'lien', 'legende', 'bordure', 'ombre'];
				if (Object.keys(block).some((key) => !allowed.includes(key))) fail(`champ « ${field} » : propriété inconnue pour une image.`);
				const image = imageClient(block.image, `${field}.image`);
				for (const key of ['largeur', 'largeur_max', 'hauteur', 'hauteur_max', 'espacement_haut', 'espacement_bas', 'arrondi']) {
					const value = block[key];
					if (value !== undefined && value !== 0 && !(typeof value === 'string' && /^(?:0|(?:\d+(?:\.\d+)?)(?:px|rem|%|vh|vw))$/.test(value)) && !(key === 'hauteur' && value === 'auto')) fail(`champ « ${field}.${key} » : dimension valide attendue.`);
				}
				for (const [key, values] of Object.entries({ affichage: ['conteneur', 'pleine-largeur', 'plein-ecran'], ajustement: ['contain', 'cover'], position_image: ['centre', 'gauche', 'droite', 'haut', 'bas'], alignement: ['gauche', 'centre', 'droite'], bordure: ['aucune', 'fine'], ombre: ['aucune', 'discrete', 'marquee'] })) {
					if (block[key] !== undefined && !values.includes(block[key])) fail(`champ « ${field}.${key} » : valeur inconnue.`);
				}
				if (block.ratio !== undefined && (typeof block.ratio !== 'string' || !/^(?:original|[1-9]\d{0,3}:[1-9]\d{0,3})$/.test(block.ratio))) fail(`champ « ${field}.ratio » : original ou ratio positif attendu.`);
				if (block.couleur_fond !== undefined && (typeof block.couleur_fond !== 'string' || !/^#[0-9a-f]{6}$/i.test(block.couleur_fond))) fail(`champ « ${field}.couleur_fond » : couleur hexadécimale à six chiffres attendue.`);
				if (block.lien !== undefined && (typeof block.lien !== 'string' || !Object.hasOwn(liens ?? {}, block.lien))) fail(`champ « ${field}.lien » : lien déclaré attendu.`);
				return { ...block, ...Object.fromEntries(['largeur', 'largeur_max', 'hauteur', 'hauteur_max', 'espacement_haut', 'espacement_bas', 'arrondi'].filter((key) => block[key] === 0).map((key) => [key, '0'])), image, actif: block.actif ?? true, ...(block.legende !== undefined ? { legende: localized(block.legende, `${field}.legende`, fail) } : {}) };
			}
			if (block.type === 'grille-modules' && Object.keys(block).some((key) => !['id', 'type', 'actif', 'titre', 'surtitre', 'description', 'colonnes', 'couleur_fond', 'couleur_titre', 'couleur_texte'].includes(key))) fail(`champ « ${field} » : propriété inconnue pour une grille de modules.`);
			const imageOnly = ['affichage', 'largeur', 'largeur_max', 'hauteur', 'hauteur_max', 'ajustement', 'position_image', 'alignement', 'ratio', 'espacement_haut', 'espacement_bas', 'arrondi', 'lien', 'legende', 'bordure', 'ombre'];
			if (imageOnly.some((key) => block[key] !== undefined)) fail(`champ « ${field} » : options réservées au bloc image.`);
			for (const key of ['modules_automatiques', 'cartes_cliquables']) if (block[key] !== undefined && (!['cartes-editoriales', 'cartes-icones'].includes(block.type) || typeof block[key] !== 'boolean')) fail(`champ « ${field}.${key} » : booléen réservé aux cartes éditoriales ou avec icônes.`);
			if (block.position_icone !== undefined && (!['cartes-editoriales', 'cartes-icones'].includes(block.type) || !['dessus', 'cote'].includes(block.position_icone))) fail(`champ « ${field}.position_icone » : dessus ou cote attendu pour les cartes.`);
			if (block.colonnes !== undefined && (!Number.isInteger(block.colonnes) || block.colonnes < 1 || block.colonnes > 5)) fail(`champ « ${field}.colonnes » : entier de 1 à 5 attendu.`);
			for (const key of ['couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_liens']) if (block[key] !== undefined && (typeof block[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(block[key]))) fail(`champ « ${field}.${key} » : couleur hexadécimale à six chiffres attendue.`);
			for (const key of ['couleur_bouton_fond', 'couleur_bouton_texte']) if (block[key] !== undefined && (typeof block[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(block[key]))) fail(`champ « ${field}.${key} » : couleur hexadécimale à six chiffres attendue.`);
			if (block.boutons !== undefined && !Array.isArray(block.boutons)) fail(`champ « ${field}.boutons » : liste attendue.`);
			const boutons = block.boutons?.map((button, index) => {
				if (!button || typeof button !== 'object' || Array.isArray(button) || Object.keys(button).some((key) => !['titre', 'lien', 'fleche'].includes(key))) fail(`champ « ${field}.boutons.${index} » : objet titre et lien attendu.`);
				if (typeof button.lien !== 'string' || !Object.hasOwn(liens ?? {}, button.lien)) fail(`champ « ${field}.boutons.${index}.lien » : lien déclaré attendu.`);
				if (button.fleche !== undefined && typeof button.fleche !== 'boolean') fail(`champ « ${field}.boutons.${index}.fleche » : booléen attendu.`);
				return { titre: localized(button.titre, `${field}.boutons.${index}.titre`, fail), lien: button.lien, ...(button.fleche !== undefined ? { fleche: button.fleche } : {}) };
			});
			if (block.elements !== undefined && !Array.isArray(block.elements)) fail(`champ « ${field}.elements » : liste attendue.`);
			if (block.type === 'texte-image' && block.image === undefined) fail(`champ « ${field}.image » : image requise.`);
			if (block.image !== undefined && block.type !== 'texte-image') fail(`champ « ${field}.image » : réservé au bloc texte-image.`);
			if (block.videos_automatiques !== undefined && (block.type !== 'multimedia' || typeof block.videos_automatiques !== 'boolean')) fail(`champ « ${field}.videos_automatiques » : booléen réservé au bloc multimedia.`);
			if (block.type === 'multimedia' && (block.videos_automatiques ? block.videos !== undefined : (!Array.isArray(block.videos) || block.videos.some((key) => typeof key !== 'string' || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*#[0-9]+$/.test(key))))) fail(`champ « ${field}.videos » : choisissez une liste de références ou la sélection automatique.`);
			if (block.type !== 'multimedia' && (block.videos !== undefined || block.lien_bibliotheque !== undefined)) fail(`champ « ${field}.videos » : réservé au bloc multimedia.`);
			if (block.lien_bibliotheque !== undefined && (typeof block.lien_bibliotheque !== 'string' || !Object.hasOwn(liens ?? {}, block.lien_bibliotheque))) fail(`champ « ${field}.lien_bibliotheque » : lien déclaré attendu.`);
			const elements = (block.elements ?? []).map((item, i) => {
				const itemField = `${field}.elements.${i}`;
				if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['titre', 'description', 'surtitre', 'lien', 'mise_en_avant', 'icone', 'module', 'fleche', 'libelle_lien', 'image', 'couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_liens'].includes(key))) fail(`champ « ${itemField} » : objet attendu.`);
				if (item.lien !== undefined && (typeof item.lien !== 'string' || !Object.hasOwn(liens ?? {}, item.lien))) fail(`champ « ${itemField}.lien » : lien déclaré attendu.`);
				if (item.mise_en_avant !== undefined && typeof item.mise_en_avant !== 'boolean') fail(`champ « ${itemField}.mise_en_avant » : booléen attendu.`);
				if (item.module !== undefined && !MODULE_KEYS.includes(item.module)) fail(`champ « ${itemField}.module » : module inconnu.`);
				if (item.module !== undefined && item.icone !== undefined) fail(`champ « ${itemField} » : choisissez un module ou une icône.`);
				if (item.icone !== undefined && !['info', 'external', 'globe', 'shield', 'arrow-right'].includes(item.icone)) fail(`champ « ${itemField}.icone » : icône inconnue.`);
				if (item.fleche !== undefined && typeof item.fleche !== 'boolean') fail(`champ « ${itemField}.fleche » : booléen attendu.`);
				if (item.libelle_lien !== undefined && item.lien === undefined) fail(`champ « ${itemField}.libelle_lien » : un lien est requis.`);
				if (item.image !== undefined && block.type !== 'cartes-images') fail(`champ « ${itemField}.image » : réservé aux cartes avec images.`);
				for (const key of ['couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_liens']) if (item[key] !== undefined && (typeof item[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(item[key]))) fail(`champ « ${itemField}.${key} » : couleur hexadécimale à six chiffres attendue.`);
				return { titre: localized(item.titre ?? (block.modules_automatiques && item.module ? MODULES.find((module) => module.key === item.module)?.name : undefined), `${itemField}.titre`, fail), ...(item.description !== undefined ? { description: localized(item.description, `${itemField}.description`, fail) } : {}), ...(item.surtitre !== undefined ? { surtitre: localized(item.surtitre, `${itemField}.surtitre`, fail) } : {}), ...(item.lien !== undefined ? { lien: item.lien } : {}), ...(item.mise_en_avant !== undefined ? { mise_en_avant: item.mise_en_avant } : {}), ...(item.fleche !== undefined ? { fleche: item.fleche } : {}), ...(item.icone !== undefined ? { icone: item.icone } : {}), ...(item.module !== undefined ? { module: item.module } : {}), ...(item.libelle_lien !== undefined ? { libelle_lien: localized(item.libelle_lien, `${itemField}.libelle_lien`, fail) } : {}), ...(item.image !== undefined ? { image: imageClient(item.image, `${itemField}.image`) } : {}), ...Object.fromEntries(['couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_liens'].filter((key) => item[key] !== undefined).map((key) => [key, item[key]])) };
			});
			return { id: block.id, type: block.type, titre: localized(block.titre, `${field}.titre`, fail), ...(block.surtitre !== undefined ? { surtitre: localized(block.surtitre, `${field}.surtitre`, fail) } : {}), ...(block.description !== undefined ? { description: localized(block.description, `${field}.description`, fail) } : {}), ...(block.image !== undefined ? { image: imageClient(block.image, `${field}.image`) } : {}), ...(block.videos !== undefined ? { videos: [...block.videos] } : {}), ...(block.videos_automatiques !== undefined ? { videos_automatiques: block.videos_automatiques } : {}), ...(block.lien_bibliotheque !== undefined ? { lien_bibliotheque: block.lien_bibliotheque } : {}), ...(boutons !== undefined ? { boutons } : {}), ...Object.fromEntries(['couleur_fond', 'couleur_titre', 'couleur_texte', 'couleur_liens', 'couleur_bouton_fond', 'couleur_bouton_texte'].filter((key) => block[key] !== undefined).map((key) => [key, block[key]])), actif: block.actif ?? true, colonnes: block.colonnes ?? 3, ...(block.modules_automatiques !== undefined ? { modules_automatiques: block.modules_automatiques } : {}), ...(block.cartes_cliquables !== undefined ? { cartes_cliquables: block.cartes_cliquables } : {}), ...(block.position_icone !== undefined ? { position_icone: block.position_icone } : {}), elements };
		});
		page_accueil = home.blocs === undefined ? undefined : { blocs };
	}
	let footer;
	if (data.footer !== undefined) {
		const config = data.footer;
		const footerKeys = ['colonnes', 'logo', 'nom', 'description', 'copyright', 'couleur_fond', 'couleur_titres', 'couleur_texte', 'couleur_liens', 'mentions_legales'];
		if (!config || typeof config !== 'object' || Array.isArray(config) || Object.keys(config).some((key) => !footerKeys.includes(key))) fail('champ « footer » : objet de configuration attendu.');
		if (config.logo !== undefined && !['client', 'linagora', 'aucun'].includes(config.logo)) fail('champ « footer.logo » : client, linagora ou aucun attendu.');
		if (config.logo === 'client' && !data.logo) fail('champ « footer.logo » : le logo du client doit être déclaré.');
		for (const key of ['couleur_fond', 'couleur_titres', 'couleur_texte', 'couleur_liens']) {
			if (config[key] !== undefined && (typeof config[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(config[key]))) fail(`champ « footer.${key} » : couleur hexadécimale à six chiffres attendue.`);
		}
		if (config.mentions_legales !== undefined && (typeof config.mentions_legales !== 'string' || !Object.hasOwn(liens ?? {}, config.mentions_legales))) fail('champ « footer.mentions_legales » : lien déclaré attendu.');
		if (config.colonnes !== undefined && !Array.isArray(config.colonnes)) fail('champ « footer.colonnes » : liste attendue.');
		const colonnes = config.colonnes?.map((column, i) => {
			const field = `footer.colonnes.${i}`;
			if (!column || typeof column !== 'object' || Array.isArray(column) || Object.keys(column).some((key) => !['titre', 'liens'].includes(key))) fail(`champ « ${field} » : objet attendu.`);
			if (!Array.isArray(column.liens)) fail(`champ « ${field}.liens » : liste attendue.`);
			return { titre: localized(column.titre, `${field}.titre`, fail), liens: column.liens.map((item, j) => {
				const itemField = `${field}.liens.${j}`;
				if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['titre', 'lien'].includes(key))) fail(`champ « ${itemField} » : objet attendu.`);
				if (typeof item.lien !== 'string' || !Object.hasOwn(liens ?? {}, item.lien)) fail(`champ « ${itemField}.lien » : lien déclaré attendu.`);
				return { titre: localized(item.titre, `${itemField}.titre`, fail), lien: item.lien };
			}) };
		});
		footer = {
			...(colonnes !== undefined ? { colonnes } : {}),
			...Object.fromEntries(['logo', 'couleur_fond', 'couleur_titres', 'couleur_texte', 'couleur_liens', 'mentions_legales'].filter((key) => config[key] !== undefined).map((key) => [key, config[key]])),
			...Object.fromEntries(['nom', 'description', 'copyright'].filter((key) => config[key] !== undefined).map((key) => [key, localized(config[key], `footer.${key}`, fail)])),
		};
	}
	let bouton_flottant;
	if (data.bouton_flottant !== undefined) {
		const button = data.bouton_flottant;
		const buttonKeys = ['actif', 'titre', 'lien', 'position', 'mobile', 'ordinateur', 'icone', 'couleur_fond', 'couleur_texte', 'taille', 'forme', 'nouvel_onglet', 'mode', 'fenetre'];
		if (!button || typeof button !== 'object' || Array.isArray(button) || Object.keys(button).some((key) => !buttonKeys.includes(key))) fail('champ « bouton_flottant » : objet attendu.');
		if (button.actif !== undefined && typeof button.actif !== 'boolean') fail('champ « bouton_flottant.actif » : booléen attendu.');
		if (button.mobile !== undefined && typeof button.mobile !== 'boolean') fail('champ « bouton_flottant.mobile » : booléen attendu.');
		for (const key of ['ordinateur', 'nouvel_onglet']) if (button[key] !== undefined && typeof button[key] !== 'boolean') fail(`champ « bouton_flottant.${key} » : booléen attendu.`);
		for (const key of ['couleur_fond', 'couleur_texte']) if (button[key] !== undefined && (typeof button[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(button[key]))) fail(`champ « bouton_flottant.${key} » : couleur hexadécimale à six chiffres attendue.`);
		if (button.icone !== undefined && !['info', 'external', 'globe', 'shield', 'arrow-right'].includes(button.icone)) fail('champ « bouton_flottant.icone » : icône inconnue.');
		if (button.taille !== undefined && !['petit', 'normal', 'grand'].includes(button.taille)) fail('champ « bouton_flottant.taille » : petit, normal ou grand attendu.');
		if (button.forme !== undefined && !['arrondi', 'pilule'].includes(button.forme)) fail('champ « bouton_flottant.forme » : arrondi ou pilule attendu.');
		if (button.position !== undefined && !['bas-droite', 'bas-gauche'].includes(button.position)) fail('champ « bouton_flottant.position » : bas-droite ou bas-gauche attendu.');
		if (button.mode !== undefined && !['lien', 'fenetre'].includes(button.mode)) fail('champ « bouton_flottant.mode » : lien ou fenetre attendu.');
		let fenetre;
		if (button.fenetre !== undefined) {
			const panel = button.fenetre;
			if (!panel || typeof panel !== 'object' || Array.isArray(panel) || Object.keys(panel).some((key) => !['titre', 'description', 'liens', 'couleur_fond', 'couleur_texte', 'couleur_liens'].includes(key))) fail('champ « bouton_flottant.fenetre » : objet attendu.');
			if (!Array.isArray(panel.liens)) fail('champ « bouton_flottant.fenetre.liens » : liste attendue.');
			for (const key of ['couleur_fond', 'couleur_texte', 'couleur_liens']) if (panel[key] !== undefined && (typeof panel[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(panel[key]))) fail(`champ « bouton_flottant.fenetre.${key} » : couleur hexadécimale à six chiffres attendue.`);
			fenetre = { ...Object.fromEntries(['couleur_fond', 'couleur_texte', 'couleur_liens'].filter((key) => panel[key] !== undefined).map((key) => [key, panel[key]])), titre: localized(panel.titre, 'bouton_flottant.fenetre.titre', fail), ...(panel.description !== undefined ? { description: localized(panel.description, 'bouton_flottant.fenetre.description', fail) } : {}), liens: panel.liens.map((item, index) => {
				if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['titre', 'lien', 'label'].includes(key)) || typeof item.lien !== 'string' || !Object.hasOwn(liens ?? {}, item.lien)) fail(`champ « bouton_flottant.fenetre.liens.${index} » : titre et lien déclaré attendus.`);
				return { titre: localized(item.titre, `bouton_flottant.fenetre.liens.${index}.titre`, fail), lien: item.lien, ...(item.label !== undefined ? { label: localized(item.label, `bouton_flottant.fenetre.liens.${index}.label`, fail) } : {}) };
			}) };
		}
		if (button.actif !== false && button.mode === 'fenetre' && !fenetre) fail('champ « bouton_flottant.fenetre » : requis en mode fenetre.');
		if (button.actif !== false && button.mode !== 'fenetre' && (typeof button.lien !== 'string' || !Object.hasOwn(liens ?? {}, button.lien))) fail('champ « bouton_flottant.lien » : lien déclaré attendu.');
		if (button.lien !== undefined && (typeof button.lien !== 'string' || !Object.hasOwn(liens ?? {}, button.lien))) fail('champ « bouton_flottant.lien » : lien déclaré attendu.');
		bouton_flottant = { actif: button.actif ?? true, ...(button.titre !== undefined ? { titre: localized(button.titre, 'bouton_flottant.titre', fail) } : {}), ...(button.lien !== undefined ? { lien: button.lien } : {}), position: button.position ?? 'bas-droite', mobile: button.mobile ?? true, ...(button.mode !== undefined ? { mode: button.mode } : {}), ...(fenetre ? { fenetre } : {}), ...Object.fromEntries(['ordinateur', 'nouvel_onglet', 'icone', 'couleur_fond', 'couleur_texte', 'taille', 'forme'].filter((key) => button[key] !== undefined).map((key) => [key, button[key]])) };
		if (bouton_flottant.actif && !bouton_flottant.titre) fail('champ « bouton_flottant.titre » : texte français attendu.');
	}

	// Pages publiques qui citent le client comme partenaire (chemin sans la langue : « deployer/ecs »).
	const partenaire = data.partenaire ?? [];
	if (!Array.isArray(partenaire) || !partenaire.every((path) => typeof path === 'string' && /^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(path))) {
		fail('champ « partenaire » : liste de chemins de pages sans la langue attendue, par exemple [deployer/ecs].');
	}
	return { id, nom, groupe: data.groupe, modules: [...modules], logo: data.logo, instance: { ...instance }, accueil, partenaire: [...partenaire], ...(hero ? { hero } : {}), ...(liens ? { liens } : {}), ...(navigation ? { navigation } : {}), ...(page_accueil ? { page_accueil } : {}), ...(footer ? { footer } : {}), ...(bouton_flottant ? { bouton_flottant } : {}) };
}

/**
 * Vrai si le nom du client peut figurer dans ce fichier d'un build (chemin relatif au dossier du build) :
 * une page publique qui le cite comme partenaire (`partenaire:`), dans chaque langue, ou l'index Pagefind,
 * tiré des pages. Une autre page qui citerait le client reste signalée par le test de fuite.
 */
export function citeCommePartenaire(client, relativePath) {
	if (client.partenaire.length === 0) return false;
	if (relativePath.startsWith('pagefind/')) return true;
	const [locale, ...rest] = relativePath.split('/');
	return locale in LOCALES && client.partenaire.some((path) => rest.join('/') === `${path}/index.html`);
}

/** Texte par langue, `fr` obligatoire. */
function localized(value, field, fail) {
	if (!value || typeof value !== 'object') fail(`champ « ${field} » : texte français (fr) attendu.`);
	for (const [locale, text] of Object.entries(value)) {
		if (!(locale in LOCALES)) fail(`champ « ${field}.${locale} » : langue inconnue.`);
		if (typeof text !== 'string') fail(`champ « ${field}.${locale} » : texte attendu.`);
	}
	if (typeof value.fr !== 'string' || !value.fr.trim()) fail(`champ « ${field} » : texte français (fr) attendu.`);
	return { ...value };
}

/** `fr/index.mdx` → `fr/mon-espace` ; `en/support.md` → `en/mon-espace/support` (segments comme Starlight). */
export function clientPageId(entry) {
	const [locale, ...rest] = entry.replace(/\\/g, '/').replace(/\.mdx?$/, '').split('/');
	if (!(locale in LOCALES) || rest.length === 0) {
		throw new Error(`Page réservée ${entry} : rangez-la sous une langue (${Object.keys(LOCALES).join('/, ')}/).`);
	}
	if (rest.at(-1) === 'index') rest.pop();
	return [locale, CLIENT_PAGES_DIR, ...rest.map((segment) => githubSlug(segment))].join('/');
}

/** Vrai pour l'identifiant d'une page réservée (`<langue>/mon-espace[/…]`). */
export function isClientPageId(id) {
	const [, second] = id.split('/');
	return second === CLIENT_PAGES_DIR;
}

/** Vrai si une page reste dans l'espace du client : sans module, ou d'un module souscrit. */
export function inClientModules(moduleKey, client) {
	return !moduleKey || client.modules.includes(moduleKey === 'bureautique' ? 'office' : moduleKey);
}

/** Contenu exclu de cet espace par les modules ou les rubriques du menu commun. */
export function excludedFromClient(page, client) {
	return !inClientModules(pageModuleKey(page), client) || isHiddenSidebarPath(splitId(page.id).path, client.navigation?.lateral_masquer);
}

/** Tous les clients, validés ; deux clients ne partagent pas un groupe. */
export function loadClients(dir = CLIENTS_DIR) {
	const clients = listClientIds(dir).map((id) => loadClient(id, dir));
	const owners = new Map();
	for (const client of clients) {
		if (owners.has(client.groupe)) {
			throw new Error(
				`${join(dir, client.id, 'client.yml')} : champ « groupe » : « ${client.groupe} » est déjà le groupe de ${owners.get(client.groupe)}.`
			);
		}
		owners.set(client.groupe, client.id);
	}
	return clients;
}
