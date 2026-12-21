// Espaces clients : un dossier par client dans clients/<id>/
// (docs/superpowers/specs/2026-11-21-espaces-clients-design.md).
// Le build d'un client ne lit que son dossier ; les autres builds ne lisent que la liste des noms.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { slug as githubSlug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';
import { LOCALES } from './locales.mjs';
import { MODULES } from '../data/modules.ts';
import { clientFile } from '../lib/custom-home/client-file.mjs';
import { parseClientHtml } from '../lib/custom-home/html.mjs';
import { isolateClientCss } from '../lib/custom-home/css.mjs';
import { validateBrandLogo, validateRasterImage } from '../lib/custom-home/brand-logo.mjs';

export const CLIENTS_DIR = 'clients';

/** Dossier, sous chaque langue, des pages réservées d'un client : `<langue>/mon-espace/…`. */
export const CLIENT_PAGES_DIR = 'mon-espace';

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
/** Préfixes d'URL déjà pris à la racine du domaine des espaces clients. */
const RESERVED_IDS = new Set([...Object.keys(LOCALES), 'oauth2', 'pagefind']);
const FIELDS = new Set(['nom', 'groupe', 'modules', 'logo', 'instance', 'accueil', 'partenaire', 'homepage', 'brandLogo', 'cartes_modules']);
const MODULE_KEYS = MODULES.map((module) => module.key);
const LOCAL_EXAMPLES = new Set(['exemple-crise']);

/** Exemples réservés au serveur local, même si leur marqueur est retiré par erreur. */
export function isLocalExample(id, dir = CLIENTS_DIR) {
	return LOCAL_EXAMPLES.has(id) || existsSync(join(dir, id, '.recette-locale'));
}

/** Identifiants des clients : sous-dossiers de clients/, triés (les noms en `_` ou `.` sont ignorés). */
export function listClientIds(dir = CLIENTS_DIR) {
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((name) => !/^[._]/.test(name) && statSync(join(dir, name)).isDirectory() && !isLocalExample(name, dir))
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
	let cartesModules;
	if (data.cartes_modules !== undefined) {
		if (!data.cartes_modules || typeof data.cartes_modules !== 'object' || Array.isArray(data.cartes_modules)) fail('champ « cartes_modules » : objet attendu.');
		cartesModules = {};
		for (const [key, card] of Object.entries(data.cartes_modules)) {
			if (!modules.includes(key)) fail(`champ « cartes_modules.${key} » : module non souscrit.`);
			if (!card || typeof card !== 'object' || Array.isArray(card)) fail(`champ « cartes_modules.${key} » : objet attendu.`);
			for (const field of Object.keys(card)) if (!['description', 'ressources'].includes(field)) fail(`champ « cartes_modules.${key}.${field} » inconnu.`);
			const description = card.description === undefined ? undefined : localized(card.description, `cartes_modules.${key}.description`, fail);
			if (card.ressources !== undefined && (!Array.isArray(card.ressources) || card.ressources.some((item) => !item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((field) => field !== 'page') || typeof item.page !== 'string' || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(item.page)))) fail(`champ « cartes_modules.${key}.ressources » : liste de pages attendue.`);
			cartesModules[key] = { ...(description ? { description } : {}), ...(card.ressources ? { ressources: card.ressources } : {}) };
		}
	}
	if (data.brandLogo !== undefined) {
		if (!['brand-logo.svg', 'brand-logo.png', 'brand-logo.webp'].includes(data.brandLogo)) fail('champ « brandLogo » : nom de fichier non autorisé.');
		try { validateBrandLogo(clientFile(join(dir, id), data.brandLogo, ['.svg', '.png', '.webp'])); }
		catch (error) { fail(`champ « brandLogo » : ${error.message}`); }
	}
	let homepage;
	if (data.homepage !== undefined) {
		if (!data.homepage || typeof data.homepage !== 'object' || Array.isArray(data.homepage)) fail('champ « homepage » : objet attendu.');
		homepage = {};
		for (const [key, name] of Object.entries(data.homepage)) {
			if (!(key in LOCALES) && key !== 'css') fail(`champ « homepage.${key} » inconnu.`);
			try {
				const path = clientFile(join(dir, id), name, key === 'css' ? ['.css'] : ['.html']);
				const content = readFileSync(path, 'utf8');
				if (key === 'css') isolateClientCss(content);
				else {
					const tree = parseClientHtml(content);
					const checkImages = (node) => {
						if (node.tagName === 'img') {
							const src = node.attrs.find((attribute) => attribute.name === 'src')?.value;
							if (!src?.startsWith('media/')) throw new Error('Une image doit provenir du dossier media du client.');
							validateRasterImage(clientFile(join(dir, id), src, ['.png', '.jpg', '.jpeg', '.webp', '.gif']));
							if (!node.attrs.some((attribute) => attribute.name === 'alt')) throw new Error('Une image doit posséder un texte alternatif.');
						}
						for (const child of node.childNodes ?? []) checkImages(child);
					};
					checkImages(tree);
				}
				homepage[key] = name;
			} catch (error) { fail(`champ « homepage.${key} » : ${error.message}`); }
		}
		if (!homepage.fr) fail('champ « homepage.fr » : fichier français attendu.');
	}

	// Pages publiques qui citent le client comme partenaire (chemin sans la langue : « deployer/ecs »).
	const partenaire = data.partenaire ?? [];
	if (!Array.isArray(partenaire) || !partenaire.every((path) => typeof path === 'string' && /^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(path))) {
		fail('champ « partenaire » : liste de chemins de pages sans la langue attendue, par exemple [deployer/ecs].');
	}
	return { id, nom, groupe: data.groupe, modules: [...modules], logo: data.logo, instance: { ...instance }, accueil, partenaire: [...partenaire], ...(homepage ? { homepage } : {}), ...(data.brandLogo ? { brandLogo: data.brandLogo } : {}), ...(cartesModules ? { cartes_modules: cartesModules } : {}) };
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
	return !moduleKey || client.modules.includes(moduleKey);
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
