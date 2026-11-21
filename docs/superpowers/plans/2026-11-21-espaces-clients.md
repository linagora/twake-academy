# Espaces clients authentifiés — plan d'implémentation (prototype)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** construire, à partir des mêmes sources Markdown, un espace statique par client (Docaposte, Mauritius Telecom) qui ne contient que le public, les modules souscrits et le contenu réservé du client, servi par nginx selon le groupe transmis par le SSO, avec un simulateur de SSO pour la démonstration.

**Architecture:** une audience `client:<id>` s'ajoute à `public` et `interne` dans `src/config/audiences.mjs`. `KB_CLIENT=<id>` produit un build Astro sous le préfixe `/<id>` (`dist/clients/<id>/`) : le chargeur de pages écarte les modules non souscrits et ajoute les pages de `clients/<id>/docs/` ; le plugin de blocs retire les `<Client id>` des autres ; un plugin réécrit les liens Markdown. `npm run build:clients` génère aussi la configuration nginx (accès par `X-Forwarded-Groups`) ; un simulateur Node prend la place d'oauth2-proxy pour la démonstration Docker.

**Tech Stack:** Astro 7, Starlight 0.43, Sätteri (plugins mdast), Node ≥ 22.23.4 (`node --test`, import natif de `.ts`), `yaml`, `github-slugger`, nginx-unprivileged 1.30.6, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-11-21-espaces-clients-design.md` (à lire avant chaque tâche).

## Global Constraints

- Le contenu réservé n'apparaît jamais hors de son build : ni HTML, ni JS, ni index Pagefind, ni sitemap, ni fichier copié (critère d'acceptation n° 1, `npm run check:leaks`).
- Les builds `public` et `interne` gardent leurs adresses et leur contenu : `npm run check` doit passer à la fin de chaque tâche.
- Le build d'un client ne lit que `clients/<id>/` : aucun `import.meta.glob` ni lecture de fichier sur les autres dossiers clients ; les builds public et interne ne lisent que la liste des noms de dossiers.
- Aucune adresse e-mail de personne invitée dans un fichier versionné (ni code, ni plan, ni commit) : seulement dans `clients/<id>/invites.local.yml`, ignoré par Git et par Docker.
- Rien d'inventé dans le contenu des espaces : textes réservés en `[À COMPLÉTER : …]`, seul le message d'accueil est écrit. Aucun logo de Docaposte ni de Mauritius Telecom n'est téléchargé.
- Messages d'erreur et commits en français ; commits terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Aucune dépendance nouvelle, aucun CDN ni traceur ; médias jamais dans `public/`.
- Le simulateur de SSO n'entre dans aucune image ni dans aucun manifeste de production.
- Docker demande `sudo` sur le VPS : les commandes Docker du plan passent par `KB_DOCKER` (défaut `docker`, sur le VPS `KB_DOCKER="sudo docker"`).

## Review Focus

- Un groupe qui est le préfixe ou une sous-chaîne d'un autre (`docaposte` / `docaposte-rh`), ou qui contient un caractère spécial d'expression régulière (`groupe.fr`) : seul l'élément entier de la liste ouvre l'accès. Test : tâche 10, `groupPattern`.
- Un identifiant de client égal à une langue ou à un préfixe réservé (`fr`, `en`, `oauth2`) : refusé dès la lecture de la configuration. Test : tâche 2.
- Les liens construits depuis `Astro.url.pathname` sous `/<id>/` (sélecteur de langue, fil d'Ariane, libellés de modules du menu) restent dans le préfixe. Tests : tâche 1 (`splitPathname` avec préfixe, aller-retour de langue) et tâche 9 (`check:links` refuse un lien hors préfixe).
- Une page commune rangée par erreur sous `src/content/docs/<langue>/mon-espace/` : le build échoue avec un message clair au lieu de la mêler aux pages réservées. Test : tâche 5, `scopedStore`.
- Une personne membre de deux clients : accès aux deux espaces, et `/` mène au premier client par ordre alphabétique (ordre stable des règles). Test : tâche 10, `accessMaps`.

## Structure des fichiers

| Fichier | Rôle |
|---|---|
| `src/lib/urls.mjs` (nouveau) | adresses des pages avec le préfixe du build |
| `src/config/clients.mjs` (nouveau) | dossiers `clients/<id>/` : liste, lecture et validation de `client.yml`, identifiants des pages réservées, filtre par module |
| `src/config/audiences.mjs` | audience `client:<id>`, `KB_CLIENT`, blocs `<Client>` |
| `src/config/site.ts`, `src/env.d.ts` | nature du build, configuration du client courant, navigation |
| `src/plugins/scoped-store.mjs` (nouveau) | vue du store de contenu pour deux chargeurs `glob` |
| `src/plugins/audience-loader.mjs` | filtre par module, pages réservées |
| `src/plugins/audience-blocks.mjs`, `src/components/Client.astro` (nouveau) | blocs `<Client id>` |
| `src/plugins/internal-links.mjs` (nouveau) | liens Markdown écrits à la main |
| `scripts/lib/content.mjs` | pages réservées, pages publiées par un build, personnes invitées |
| `src/components/Brand.astro`, `InternalBanner.astro`, `home/Home.astro`, `src/overrides/Header.astro`, `PageTitle.astro`, `src/config/home.ts` | habillage, bouton vers l'instance |
| `scripts/check-leaks.mjs`, `scripts/check-links.mjs` | contrôles étendus aux espaces clients |
| `scripts/lib/nginx-clients.mjs` (nouveau), `deploy/nginx/clients.conf` (nouveau) | règles nginx générées, pages communes |
| `scripts/build-clients.mjs` (nouveau) | builds des clients et configuration de démonstration |
| `scripts/lib/personas.mjs`, `scripts/simulateur-sso.mjs` (nouveaux) | simulateur de SSO (prototype) |
| `deploy/docker-compose.clients-demo.yml`, `scripts/check-acces-clients.mjs` (nouveaux) | démonstration et contrôle d'accès |
| `clients/docaposte/`, `clients/mauritius-telecom/` (nouveaux) | les deux espaces du prototype |

---

### Task 1: Liens avec le préfixe du build

**Files:**
- Create: `src/lib/urls.mjs`, `src/lib/urls.test.mjs`
- Modify: `src/lib/pages.ts:13-21`, `src/lib/navigation.ts:50-56`

**Interfaces:**
- Produces: `normalizeBase(base: string): string` ; `urlHelpers(base: string, locales: string[], defaultLocale: string): { pageUrl(locale, path?): string, splitPathname(pathname): { locale, path } }`. `pageUrl` et `splitPathname` de `src/lib/pages.ts` gardent leur signature et tiennent compte de `import.meta.env.BASE_URL`.

- [ ] **Step 1: Écrire le test**

`src/lib/urls.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBase, urlHelpers } from './urls.mjs';

const sans = urlHelpers('/', ['fr', 'en'], 'fr');
const client = urlHelpers('/docaposte/', ['fr', 'en'], 'fr');

test('normalizeBase retire la barre finale', () => {
	assert.equal(normalizeBase('/'), '');
	assert.equal(normalizeBase(''), '');
	assert.equal(normalizeBase('/docaposte/'), '/docaposte');
	assert.equal(normalizeBase('/docaposte'), '/docaposte');
});

test('pageUrl sans préfixe : adresses inchangées', () => {
	assert.equal(sans.pageUrl('fr'), '/fr/');
	assert.equal(sans.pageUrl('en', 'modules/mail'), '/en/modules/mail/');
});

test('pageUrl avec préfixe', () => {
	assert.equal(client.pageUrl('fr'), '/docaposte/fr/');
	assert.equal(client.pageUrl('en', 'modules/mail'), '/docaposte/en/modules/mail/');
});

test('splitPathname retire le préfixe du build', () => {
	assert.deepEqual(client.splitPathname('/docaposte/en/modules/mail/'), { locale: 'en', path: 'modules/mail' });
	assert.deepEqual(client.splitPathname('/docaposte/'), { locale: 'fr', path: '' });
	assert.deepEqual(client.splitPathname('/docaposte'), { locale: 'fr', path: '' });
	assert.deepEqual(client.splitPathname('/fr/videos/'), { locale: 'fr', path: 'videos' });
	assert.deepEqual(sans.splitPathname('/en/'), { locale: 'en', path: '' });
});

test('splitPathname ne retire pas un préfixe partiel', () => {
	assert.deepEqual(client.splitPathname('/docaposteX/fr/'), { locale: 'fr', path: 'docaposteX/fr' });
});

test('aller-retour de langue sous préfixe (sélecteur de langue)', () => {
	const { path } = client.splitPathname('/docaposte/fr/modules/mail/');
	assert.equal(client.pageUrl('en', path), '/docaposte/en/modules/mail/');
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test src/lib/urls.test.mjs`
Expected: FAIL, `Cannot find module '…/src/lib/urls.mjs'`.

- [ ] **Step 3: Écrire `src/lib/urls.mjs`**

```js
// Adresses des pages, avec le préfixe du build (option `base` d'Astro : « / », ou « /docaposte »
// pour un espace client). Sans dépendance à Astro : testable avec node --test.

/**
 * `/docaposte/` → `/docaposte` ; `/` ou vide → ``.
 * @param {string} [base]
 * @returns {string}
 */
export function normalizeBase(base = '/') {
	return base.replace(/\/+$/, '');
}

/**
 * Fonctions d'adresse pour un préfixe et des langues donnés.
 * @param {string} base
 * @param {string[]} locales
 * @param {string} defaultLocale
 */
export function urlHelpers(base, locales, defaultLocale) {
	const prefix = normalizeBase(base);

	/**
	 * URL d'une page : `<préfixe>/<langue>/<chemin>/`.
	 * @param {string} locale
	 * @param {string} [path]
	 * @returns {string}
	 */
	const pageUrl = (locale, path = '') => `${prefix}${path ? `/${locale}/${path}/` : `/${locale}/`}`;

	/**
	 * Sépare `<préfixe>/<langue>/<chemin>/` en langue et chemin ; le préfixe est retiré s'il est présent.
	 * @param {string} pathname
	 * @returns {{ locale: string, path: string }}
	 */
	const splitPathname = (pathname) => {
		const local =
			prefix && (pathname === prefix || pathname.startsWith(`${prefix}/`)) ? pathname.slice(prefix.length) : pathname;
		const [first = '', ...rest] = local.split('/').filter(Boolean);
		if (locales.includes(first)) return { locale: first, path: rest.join('/') };
		return { locale: defaultLocale, path: [first, ...rest].filter(Boolean).join('/') };
	};

	return { pageUrl, splitPathname };
}
```

- [ ] **Step 4: Vérifier que le test passe**

Run: `node --test src/lib/urls.test.mjs`
Expected: PASS (6 tests).

- [ ] **Step 5: Brancher `src/lib/pages.ts`**

Ajouter l'import en tête (après celui de `locales.mjs`) :

```ts
import { urlHelpers } from './urls.mjs';
```

Remplacer les fonctions `pageUrl` et `splitPathname` (lignes 13 à 21) par :

```ts
const urls = urlHelpers(import.meta.env.BASE_URL, LOCALES, DEFAULT_LOCALE);

/** URL d'une page : `<préfixe>/<langue>/<chemin>/` (préfixe : option `base`, `/docaposte` pour un espace client). */
export function pageUrl(locale: string, path = ''): string {
	return urls.pageUrl(locale, path);
}

/** Sépare `<préfixe>/<langue>/<chemin>/` en langue et chemin. */
export function splitPathname(pathname: string): { locale: string; path: string } {
	return urls.splitPathname(pathname);
}
```

- [ ] **Step 6: La déconnexion revient sur le site public, sans préfixe**

Dans `src/lib/navigation.ts`, fonction `signOutUrl`, remplacer :

```ts
	const back = new URL(pageUrl(locale), SITE_URLS.public).href;
```

par :

```ts
	// Le site public n'a pas de préfixe : `/<langue>/`, même depuis un espace client.
	const back = new URL(`/${locale}/`, SITE_URLS.public).href;
```

- [ ] **Step 7: Vérifier sur un build d'essai avec préfixe**

Run:
```bash
KB_AUDIENCE=public npx astro build --base /essai --outDir node_modules/.kb-essai-base > /dev/null
grep -c 'href="/essai/fr/modules/"' node_modules/.kb-essai-base/fr/index.html
grep -rl 'href="/en/essai' node_modules/.kb-essai-base --include=*.html | wc -l
rm -rf node_modules/.kb-essai-base
```
Expected: le premier nombre ≥ 1 (navigation préfixée) ; le second `0` (plus de lien `/en/essai/…` du sélecteur de langue). Les liens Markdown écrits à la main restent sans préfixe jusqu'à la tâche 7.

- [ ] **Step 8: Vérifier que rien ne change pour public et interne**

Run: `npm run check`
Expected: exit 0 ; `check:links OK` pour `dist/public` et `dist/interne`.

- [ ] **Step 9: Commit**

```bash
git add src/lib/urls.mjs src/lib/urls.test.mjs src/lib/pages.ts src/lib/navigation.ts
git commit -m "Liens : préfixe du build (option base) dans pageUrl et splitPathname ; déconnexion vers le site public sans préfixe" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Configuration des clients

**Files:**
- Create: `src/config/clients.mjs`, `src/config/clients.test.mjs`, `clients/docaposte/client.yml`, `clients/mauritius-telecom/client.yml`
- Modify: `.gitignore`, `.dockerignore`

**Interfaces:**
- Consumes: `LOCALES` de `src/config/locales.mjs` (objet `{ fr: {…}, en: {…} }`), `MODULES` de `src/data/modules.ts` (import natif de `.ts` par Node).
- Produces: `CLIENTS_DIR = 'clients'` ; `listClientIds(dir?): string[]` ; `loadClient(id, dir?): Client` ; `loadClients(dir?): Client[]` avec `Client = { id, nom: { fr, en? }, groupe, modules: string[], logo?: 'logo.svg' | 'logo.png', instance: Record<moduleKey, url>, accueil?: { fr, en? } }`.

- [ ] **Step 1: Écrire le test**

`src/config/clients.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODULES } from '../data/modules.ts';
import { listClientIds, loadClient, loadClients } from './clients.mjs';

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
	});
});

test('loadClient : « modules: tous » donne tous les modules', () => {
	const dir = dossier({ exemple: VALIDE.replace('[mail, drive]', 'tous') });
	assert.deepEqual(loadClient('exemple', dir).modules, MODULES.map((module) => module.key));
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
	refuse(VALIDE + 'logo: logo.svg\n', 'fichier logo.svg absent');
	refuse(VALIDE + 'logo: marque.svg\n', '« logo »');
	refuse(VALIDE + 'instance:\n  agenda: https://agenda.exemple.example\n', '« instance.agenda » : module non souscrit');
	refuse(VALIDE + 'instance:\n  mail: http://mail.exemple.example\n', '« instance.mail » : adresse https');
	refuse(VALIDE.replace('nom: { fr: Exemple, en: Example }', 'nom: { en: Example }'), '« nom »');
	refuse(VALIDE + 'accueil:\n  de: Willkommen.\n', '« accueil.de » : langue inconnue');
});

test('loadClient refuse un identifiant invalide ou réservé', () => {
	for (const id of ['fr', 'en', 'oauth2', 'Exemple', 'ex_emple']) {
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
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test src/config/clients.test.mjs`
Expected: FAIL, `Cannot find module '…/src/config/clients.mjs'`.

- [ ] **Step 3: Écrire `src/config/clients.mjs`**

```js
// Espaces clients : un dossier par client dans clients/<id>/
// (docs/superpowers/specs/2026-11-21-espaces-clients-design.md).
// Le build d'un client ne lit que son dossier ; les autres builds ne lisent que la liste des noms.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { LOCALES } from './locales.mjs';
import { MODULES } from '../data/modules.ts';

export const CLIENTS_DIR = 'clients';

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
/** Préfixes d'URL déjà pris à la racine du domaine des espaces clients. */
const RESERVED_IDS = new Set([...Object.keys(LOCALES), 'oauth2']);
const FIELDS = new Set(['nom', 'groupe', 'modules', 'logo', 'instance', 'accueil']);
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
		fail(`identifiant de client « ${id} » invalide (minuscules, chiffres et tirets ; ni une langue ni « oauth2 »).`);
	}
	if (!existsSync(file)) fail('fichier introuvable.');
	const data = parseYaml(readFileSync(file, 'utf8')) ?? {};
	if (typeof data !== 'object' || Array.isArray(data)) fail('le fichier doit décrire un objet.');
	for (const key of Object.keys(data)) {
		if (!FIELDS.has(key)) fail(`champ inconnu « ${key} ».`);
	}

	const nom = localized(data.nom, 'nom', fail);
	if (typeof data.groupe !== 'string' || !data.groupe.trim()) fail('champ « groupe » manquant.');
	if (!/^[^\s,]+$/.test(data.groupe)) fail('champ « groupe » : ni espace ni virgule.');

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
	return { id, nom, groupe: data.groupe, modules: [...modules], logo: data.logo, instance: { ...instance }, accueil };
}

/** Texte par langue, `fr` obligatoire. */
function localized(value, field, fail) {
	if (!value || typeof value !== 'object' || typeof value.fr !== 'string' || !value.fr.trim()) {
		fail(`champ « ${field} » : texte français (fr) attendu.`);
	}
	for (const [locale, text] of Object.entries(value)) {
		if (!(locale in LOCALES)) fail(`champ « ${field}.${locale} » : langue inconnue.`);
		if (typeof text !== 'string') fail(`champ « ${field}.${locale} » : texte attendu.`);
	}
	return { ...value };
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
```

- [ ] **Step 4: Créer les deux espaces du prototype**

`clients/docaposte/client.yml` :

```yaml
# Espace Docaposte (prototype des espaces clients : docs/superpowers/specs/2026-11-21-espaces-clients-design.md).
# Personnes invitées : invites.local.yml, ignoré par Git. Logo officiel et adresses d'instance : [À COMPLÉTER].
nom: { fr: Docaposte, en: Docaposte }
groupe: docaposte # [À COMPLÉTER] groupe définitif dans Twake IAM
modules: tous
accueil:
  fr: Bienvenue dans l'espace Docaposte.
  en: Welcome to the Docaposte space.
```

`clients/mauritius-telecom/client.yml` :

```yaml
# Espace Mauritius Telecom (prototype des espaces clients : docs/superpowers/specs/2026-11-21-espaces-clients-design.md).
# Personnes invitées : invites.local.yml, ignoré par Git. Logo officiel et adresses d'instance : [À COMPLÉTER].
nom: { fr: Mauritius Telecom, en: Mauritius Telecom }
groupe: mauritius-telecom # [À COMPLÉTER] groupe définitif dans Twake IAM
modules: [mail, chat, ia]
accueil:
  fr: Bienvenue dans l'espace Mauritius Telecom.
  en: Welcome to the Mauritius Telecom space.
```

- [ ] **Step 5: Ignorer les fichiers de personnes invitées**

Ajouter à la fin de `.gitignore` :

```
# Personnes invitées des espaces clients (noms, adresses) : jamais versionnées.
clients/*/invites.local.yml
```

Ajouter à la fin de `.dockerignore` :

```
clients/*/invites.local.yml
```

Run: `mkdir -p clients/docaposte && touch clients/docaposte/invites.local.yml && git check-ignore -v clients/docaposte/invites.local.yml && rm clients/docaposte/invites.local.yml`
Expected: la ligne `.gitignore:…:clients/*/invites.local.yml`.

- [ ] **Step 6: Vérifier que les tests passent**

Run: `node --test src/config/clients.test.mjs && npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/config/clients.mjs src/config/clients.test.mjs clients/docaposte/client.yml clients/mauritius-telecom/client.yml .gitignore .dockerignore
git commit -m "Espaces clients : configuration clients/<id>/client.yml validée ; espaces Docaposte et Mauritius Telecom" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Audience client

**Files:**
- Modify: `src/config/audiences.mjs`
- Create: `src/config/audiences.test.mjs`

**Interfaces:**
- Produces: `currentBuild()` renvoie `client:<id>` si `KB_CLIENT` est défini ; `clientIdOf(build): string | undefined` ; `buildKind(build): 'public' | 'interne' | 'client'` ; `audiencesOf(build): string[]` ; `isVisible(audience, build)` (inchangée pour public et interne) ; `BLOCKS = { Interne: 'interne', Client: (id) => 'client:' + id }` ; `blockAudience(name, id?): string`.

- [ ] **Step 1: Écrire le test**

`src/config/audiences.test.mjs` :

```js
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { audiencesOf, blockAudience, buildKind, clientIdOf, currentBuild, isVisible } from './audiences.mjs';

const SAVED = { KB_AUDIENCE: process.env.KB_AUDIENCE, KB_CLIENT: process.env.KB_CLIENT };
afterEach(() => {
	for (const [key, value] of Object.entries(SAVED)) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
});
const env = (vars) => {
	delete process.env.KB_AUDIENCE;
	delete process.env.KB_CLIENT;
	Object.assign(process.env, vars);
};

test('currentBuild : KB_CLIENT donne le build client:<id>', () => {
	env({ KB_CLIENT: 'docaposte' });
	assert.equal(currentBuild(), 'client:docaposte');
});

test('currentBuild : KB_CLIENT et KB_AUDIENCE ensemble sont refusés', () => {
	env({ KB_CLIENT: 'docaposte', KB_AUDIENCE: 'public' });
	assert.throws(() => currentBuild(), /ne se combinent pas/);
});

test('currentBuild : KB_CLIENT invalide refusé', () => {
	env({ KB_CLIENT: '../docaposte' });
	assert.throws(() => currentBuild(), /KB_CLIENT/);
});

test('currentBuild : sans variable, build interne (développement)', () => {
	env({});
	assert.equal(currentBuild(), 'interne');
});

test('un build client publie le public et son contenu, rien d’autre', () => {
	assert.deepEqual(audiencesOf('client:docaposte'), ['public', 'client:docaposte']);
	assert.equal(isVisible('public', 'client:docaposte'), true);
	assert.equal(isVisible('client:docaposte', 'client:docaposte'), true);
	assert.equal(isVisible('client:mauritius-telecom', 'client:docaposte'), false);
	assert.equal(isVisible('interne', 'client:docaposte'), false);
});

test('public et interne ne publient aucun contenu client', () => {
	assert.equal(isVisible('client:docaposte', 'public'), false);
	assert.equal(isVisible('client:docaposte', 'interne'), false);
	assert.equal(isVisible('interne', 'interne'), true);
});

test('clientIdOf, buildKind, blockAudience', () => {
	assert.equal(clientIdOf('client:mauritius-telecom'), 'mauritius-telecom');
	assert.equal(clientIdOf('interne'), undefined);
	assert.equal(buildKind('client:docaposte'), 'client');
	assert.equal(buildKind('public'), 'public');
	assert.equal(blockAudience('Interne'), 'interne');
	assert.equal(blockAudience('Client', 'docaposte'), 'client:docaposte');
});

test('audiencesOf refuse un build inconnu', () => {
	assert.throws(() => audiencesOf('partenaires'), /Build inconnu/);
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test src/config/audiences.test.mjs`
Expected: FAIL, `does not provide an export named 'audiencesOf'`.

- [ ] **Step 3: Modifier `src/config/audiences.mjs`**

Remplacer le bloc `BLOCKS` :

```js
/** Composants MDX de bloc réservés à une audience : <Interne>…</Interne>. */
export const BLOCKS = {
	Interne: 'interne',
};
```

par :

```js
/**
 * Composants MDX de bloc réservés : <Interne>…</Interne> (audience fixe) et
 * <Client id="docaposte">…</Client> (audience du client nommé).
 */
export const BLOCKS = {
	Interne: 'interne',
	Client: (/** @type {string} */ id) => `client:${id}`,
};

/** Audience d'un bloc réservé, d'après son nom et son attribut `id`. */
export function blockAudience(name, id) {
	const audience = BLOCKS[name];
	return typeof audience === 'function' ? audience(id) : audience;
}

/** Identifiant du client d'un build `client:<id>`, sinon `undefined`. */
export function clientIdOf(build) {
	return build.startsWith('client:') ? build.slice('client:'.length) : undefined;
}

/** Nature du build : `public`, `interne` ou `client`. */
export function buildKind(build) {
	return clientIdOf(build) ? 'client' : build;
}

/** Audiences publiées par un build ; un espace client publie le public et son propre contenu. */
export function audiencesOf(build) {
	if (Object.hasOwn(BUILDS, build)) return BUILDS[build];
	if (clientIdOf(build)) return ['public', build];
	throw new Error(`Build inconnu : ${build}`);
}
```

Remplacer `currentBuild` et `isVisible` par :

```js
/** Build courant : `client:<id>` si KB_CLIENT est défini, sinon KB_AUDIENCE. Échoue sur une valeur inconnue. */
export function currentBuild() {
	const client = process.env.KB_CLIENT;
	if (client) {
		if (process.env.KB_AUDIENCE) {
			throw new Error('KB_CLIENT et KB_AUDIENCE ne se combinent pas : un espace client est un build à part.');
		}
		if (!/^[a-z0-9][a-z0-9-]*$/.test(client)) {
			throw new Error(`KB_CLIENT="${client}" invalide (minuscules, chiffres et tirets).`);
		}
		return `client:${client}`;
	}
	const value = process.env.KB_AUDIENCE || DEFAULT_BUILD;
	if (!Object.hasOwn(BUILDS, value)) {
		throw new Error(
			`KB_AUDIENCE="${value}" inconnu. Valeurs possibles : ${Object.keys(BUILDS).join(', ')}.`
		);
	}
	return value;
}

/** Vrai si un contenu d'audience `audience` est publié dans le build `build`. */
export function isVisible(audience, build = currentBuild()) {
	return audiencesOf(build).includes(audience);
}
```

- [ ] **Step 4: Vérifier que les tests passent**

Run: `node --test src/config/audiences.test.mjs && npm test`
Expected: PASS.

- [ ] **Step 5: Vérifier les builds existants**

Run: `npm run check`
Expected: exit 0 (le plugin de blocs traite encore `Client` comme toujours caché : aucun bloc `<Client>` n'existe encore).

- [ ] **Step 6: Commit**

```bash
git add src/config/audiences.mjs src/config/audiences.test.mjs
git commit -m "Audiences : build client:<id> (KB_CLIENT), blocs <Client id>, audiencesOf" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Build d'un espace client

**Files:**
- Modify: `astro.config.mjs`, `src/config/site.ts`, `src/env.d.ts`, `src/lib/navigation.ts:15`, `src/content/i18n/fr.json`, `src/content/i18n/en.json`, `package.json`
- Create: `scripts/build-clients.mjs`

**Interfaces:**
- Consumes: `currentBuild`, `clientIdOf`, `buildKind` (tâche 3) ; `loadClient`, `loadClients` (tâche 2).
- Produces: constantes `BUILD: string`, `BUILD_KIND: BuildKind`, `CLIENT: ClientConfig | null` dans `src/config/site.ts` ; `interface ClientConfig { id: string; nom: { fr: string } & Record<string, string>; modules: string[]; instance: Record<string, string>; accueil: ({ fr: string } & Record<string, string>) | null }` ; alias Vite `@client` ; commande `npm run build:clients [-- id…]` ; sortie `dist/clients/<id>/` servie sous `/<id>/`.

- [ ] **Step 1: Configurer Astro pour un espace client**

Dans `astro.config.mjs`, ajouter aux imports :

```js
import { fileURLToPath } from 'node:url';
import { clientIdOf, currentBuild } from './src/config/audiences.mjs';
import { loadClient } from './src/config/clients.mjs';
```

(supprimer l'ancien `import { currentBuild } from './src/config/audiences.mjs';`). Après `const build = currentBuild();`, ajouter :

```js
// Espace client (KB_CLIENT) : seule la configuration de ce client est lue.
const clientId = clientIdOf(build);
const client = clientId ? loadClient(clientId) : undefined;
const CLIENTS_SITE_URL = process.env.CLIENTS_SITE_URL || 'https://academy-clients.twake.example';
```

Dans `defineConfig({…})`, remplacer les quatre premières propriétés (`site`, `outDir`, `cacheDir`, `redirects`) par :

```js
	site: client ? CLIENTS_SITE_URL : build === 'public' ? PUBLIC_SITE_URL : INTERNAL_SITE_URL,
	// Espace client servi sous /<id>/ (deploy/nginx/clients.conf).
	...(client ? { base: `/${client.id}` } : {}),
	outDir: client ? `./dist/clients/${client.id}` : `./dist/${build}`,
	// Cache de contenu séparé par build : aucune entrée d'un autre build ne peut resservir.
	cacheDir: `./node_modules/.astro-${build.replace(':', '-')}`,
	// Astro n'ajoute pas le préfixe à la cible d'une redirection : elle est donnée entière.
	redirects: { '/': client ? `/${client.id}/fr/` : '/fr/' },
```

Dans `vite.define`, ajouter :

```js
			// Client de l'espace courant (sans son groupe), `null` hors espace client.
			__KB_CLIENT__: JSON.stringify(
				client
					? { id: client.id, nom: client.nom, modules: client.modules, instance: client.instance, accueil: client.accueil ?? null }
					: null
			),
```

et, à côté de `define` dans `vite`, ajouter :

```js
		resolve: {
			// Logo du client : seul son dossier est atteignable. Hors espace client, src/assets/ (sans logo.*).
			alias: {
				'@client': fileURLToPath(new URL(client ? `./clients/${client.id}/` : './src/assets/', import.meta.url)),
			},
		},
```

- [ ] **Step 2: Déclarer les constantes**

Dans `src/env.d.ts`, remplacer `declare const __KB_BUILD__: 'public' | 'interne';` par :

```ts
declare const __KB_BUILD__: string;
declare const __KB_CLIENT__: import('./config/site').ClientConfig | null;
```

Dans `src/config/site.ts`, ajouter en tête :

```ts
import { buildKind } from './audiences.mjs';
```

Remplacer `export type Build = 'public' | 'interne';` … `export const SITE_URLS: Record<Build, string> = __KB_SITE_URLS__;` par :

```ts
/** Build courant : `public`, `interne` ou `client:<id>` (KB_AUDIENCE, KB_CLIENT), fixé par astro.config.mjs. */
export type Build = string;
export type BuildKind = 'public' | 'interne' | 'client';

export const BUILD: Build = __KB_BUILD__;
export const BUILD_KIND = buildKind(BUILD) as BuildKind;

/** Configuration publiable du client de l'espace courant (clients/<id>/client.yml, sans le groupe). */
export interface ClientConfig {
	id: string;
	nom: { fr: string } & Record<string, string>;
	modules: string[];
	instance: Record<string, string>;
	accueil: ({ fr: string } & Record<string, string>) | null;
}

/** Client de l'espace courant, `null` dans les builds public et interne. */
export const CLIENT: ClientConfig | null = __KB_CLIENT__;

/** URL de base des deux versions (PUBLIC_SITE_URL, INTERNAL_SITE_URL). */
export const SITE_URLS: Record<'public' | 'interne', string> = __KB_SITE_URLS__;
```

Remplacer `export const NAV: Record<Build, NavItem[]> = {` par `export const NAV: Record<BuildKind, NavItem[]> = {` et ajouter l'entrée après `interne: […],` :

```ts
	client: [
		{ key: 'mySpace', path: 'mon-espace' },
		{ key: 'features', path: 'modules' },
		{ key: 'videos', path: 'videos' },
		{ key: 'guides', path: 'guides' },
		{ key: 'admin', path: 'administration', homeOnly: true },
	],
```

Dans `src/lib/navigation.ts`, importer `BUILD_KIND` à la place de `BUILD` et remplacer `NAV[BUILD]` par `NAV[BUILD_KIND]`.

- [ ] **Step 3: Libellé « Mon espace »**

`src/content/i18n/fr.json`, après `"kb.nav.projects": "Projets",` : `"kb.nav.mySpace": "Mon espace",`
`src/content/i18n/en.json`, après la ligne `kb.nav.projects` : `"kb.nav.mySpace": "My space",`

- [ ] **Step 4: Écrire `scripts/build-clients.mjs`**

```js
#!/usr/bin/env node
// Construit les espaces clients : un build Astro par dossier de clients/ (dist/clients/<id>/).
// Voir docs/superpowers/specs/2026-11-21-espaces-clients-design.md.
//
// Usage : node scripts/build-clients.mjs [id…]   (sans argument : tous les clients)
import { spawnSync } from 'node:child_process';
import { loadClients } from '../src/config/clients.mjs';

const clients = loadClients(); // valide toutes les configurations, groupes uniques compris
const asked = process.argv.slice(2);
const unknown = asked.filter((id) => !clients.some((client) => client.id === id));
if (unknown.length > 0) {
	console.error(`build:clients : client(s) inconnu(s) : ${unknown.join(', ')}. Clients : ${clients.map((c) => c.id).join(', ')}.`);
	process.exit(1);
}

for (const id of asked.length > 0 ? asked : clients.map((client) => client.id)) {
	console.log(`\n▶ Espace client ${id}`);
	const env = { ...process.env, KB_CLIENT: id };
	delete env.KB_AUDIENCE;
	const result = spawnSync('npx', ['astro', 'build'], { stdio: 'inherit', env });
	if (result.status !== 0) process.exit(result.status ?? 1);
}
```

Dans `package.json`, `scripts`, après `"build:interne"` : `"build:clients": "node scripts/build-clients.mjs",`

- [ ] **Step 5: Construire un espace et vérifier le préfixe**

Run:
```bash
npm run build:clients -- docaposte
grep -o 'url=[^"]*' dist/clients/docaposte/index.html
test -f dist/clients/docaposte/fr/index.html && echo accueil
grep -c 'href="/docaposte/fr/modules/"' dist/clients/docaposte/fr/index.html
cat dist/clients/docaposte/robots.txt
```
Expected: `url=/docaposte/fr/` ; `accueil` ; un nombre ≥ 1 ; `Disallow: /`.

- [ ] **Step 6: Vérifier les autres builds**

Run: `npm run check`
Expected: exit 0.

- [ ] **Step 7: Commit**

```bash
git add astro.config.mjs src/config/site.ts src/env.d.ts src/lib/navigation.ts src/content/i18n/fr.json src/content/i18n/en.json package.json scripts/build-clients.mjs
git commit -m "Espaces clients : build KB_CLIENT=<id> sous /<id>/ (dist/clients/<id>/), npm run build:clients, navigation « Mon espace »" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Filtrage par module et pages réservées

**Files:**
- Modify: `src/config/clients.mjs`, `src/config/clients.test.mjs`, `src/plugins/audience-loader.mjs`, `astro.config.mjs` (barre latérale)
- Create: `src/plugins/scoped-store.mjs`, `src/plugins/scoped-store.test.mjs`, `clients/docaposte/docs/fr/index.mdx`, `clients/mauritius-telecom/docs/fr/index.mdx`, `clients/mauritius-telecom/docs/en/index.mdx`

**Interfaces:**
- Consumes: `pageModuleKey({ id, data })` de `src/lib/module-pages.mjs` ; `loadClient` (tâche 2) ; `clientIdOf`, `isVisible` (tâche 3).
- Produces: dans `src/config/clients.mjs` : `CLIENT_PAGES_DIR = 'mon-espace'`, `clientPageId(entry: string): string`, `isClientPageId(id: string): boolean`, `inClientModules(moduleKey: string | undefined, client: { modules: string[] }): boolean` ; `scopedStore(store, { build, visible, clientPages }): store`.

- [ ] **Step 1: Écrire les tests**

Ajouter à `src/config/clients.test.mjs` (et compléter l'import : `clientPageId, inClientModules, isClientPageId`) :

```js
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
```

`src/plugins/scoped-store.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopedStore } from './scoped-store.mjs';

const entry = (id, data = { audience: 'public' }) => ({ id, data });

function store(ids = []) {
	const map = new Map(ids.map((id) => [id, entry(id)]));
	return {
		map,
		set: (item) => (map.set(item.id, item), true),
		delete: (id) => map.delete(id),
		get: (id) => map.get(id),
		keys: () => map.keys(),
		entries: () => map.entries(),
		values: () => map.values(),
	};
}

const visibleIfPublicOrClient = (item) => ['public', 'client:docaposte'].includes(item.data.audience);

test('chaque chargeur ne voit que ses propres entrées', () => {
	const base = store(['fr/modules/mail', 'fr/mon-espace']);
	const common = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: false });
	const own = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: true });
	assert.deepEqual([...common.keys()], ['fr/modules/mail']);
	assert.deepEqual([...own.keys()], ['fr/mon-espace']);
	assert.deepEqual([...own.entries()].map(([id]) => id), ['fr/mon-espace']);
});

test('une page réservée reçoit l’audience du build', () => {
	const base = store();
	const own = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: true });
	own.set(entry('fr/mon-espace', { audience: 'interne' }));
	assert.equal(base.map.get('fr/mon-espace').data.audience, 'client:docaposte');
});

test('une entrée invisible n’est pas enregistrée', () => {
	const base = store();
	const common = scopedStore(base, { build: 'client:docaposte', visible: visibleIfPublicOrClient, clientPages: false });
	assert.equal(common.set(entry('fr/avant-vente', { audience: 'interne' })), false);
	assert.equal(base.map.has('fr/avant-vente'), false);
});

test('une page commune sous mon-espace/ fait échouer le build', () => {
	const common = scopedStore(store(), { build: 'public', visible: () => true, clientPages: false });
	assert.throws(() => common.set(entry('fr/mon-espace/x')), /réservé aux pages des clients/);
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `node --test src/config/clients.test.mjs src/plugins/scoped-store.test.mjs`
Expected: FAIL (exports manquants, module `scoped-store.mjs` introuvable).

- [ ] **Step 3: Compléter `src/config/clients.mjs`**

Ajouter l'import `import { slug as githubSlug } from 'github-slugger';` et, après `CLIENTS_DIR` :

```js
/** Dossier, sous chaque langue, des pages réservées d'un client : `<langue>/mon-espace/…`. */
export const CLIENT_PAGES_DIR = 'mon-espace';
```

Ajouter à la fin du fichier :

```js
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
```

- [ ] **Step 4: Écrire `src/plugins/scoped-store.mjs`**

```js
import { isClientPageId } from '../config/clients.mjs';
import { sansDiaposHorsInterne } from '../lib/presentation/audience.mjs';

/**
 * Vue du store de contenu pour l'un des deux chargeurs de la collection `docs` :
 * pages communes (src/content/docs/) ou pages réservées du client (clients/<id>/docs/).
 *
 * Le chargeur glob d'Astro supprime à la fin les entrées qu'il n'a pas vues : chacun ne
 * voit donc que les siennes. Seules les entrées visibles dans le build sont enregistrées ;
 * une page réservée reçoit l'audience du build (`client:<id>`).
 */
export function scopedStore(store, { build, visible, clientPages }) {
	const own = (id) => isClientPageId(id) === clientPages;
	return new Proxy(store, {
		get(target, prop) {
			if (prop === 'set') {
				return (entry) => {
					if (!own(entry.id)) {
						throw new Error(
							`« ${entry.id} » : le dossier mon-espace/ est réservé aux pages des clients (clients/<id>/docs/).`
						);
					}
					const data = clientPages ? { ...entry.data, audience: build } : entry.data;
					if (visible({ ...entry, data })) return target.set({ ...entry, data: sansDiaposHorsInterne(data, build) });
					target.delete(entry.id);
					return false;
				};
			}
			if (prop === 'keys') return () => [...target.keys()].filter(own)[Symbol.iterator]();
			if (prop === 'entries') return () => [...target.entries()].filter(([id]) => own(id))[Symbol.iterator]();
			if (prop === 'values') return () => [...target.entries()].filter(([id]) => own(id)).map(([, item]) => item)[Symbol.iterator]();
			const value = Reflect.get(target, prop, target);
			return typeof value === 'function' ? value.bind(target) : value;
		},
	});
}
```

- [ ] **Step 5: Vérifier que les tests passent**

Run: `node --test src/config/clients.test.mjs src/plugins/scoped-store.test.mjs`
Expected: PASS.

- [ ] **Step 6: Réécrire `src/plugins/audience-loader.mjs`**

```js
import { glob } from 'astro/loaders';
import { docsLoader } from '@astrojs/starlight/loaders';
import { DEFAULT_PAGE_AUDIENCE, clientIdOf, currentBuild, isVisible } from '../config/audiences.mjs';
import { CLIENTS_DIR, clientPageId, inClientModules, loadClient } from '../config/clients.mjs';
import { pageModuleKey } from '../lib/module-pages.mjs';
import { scopedStore } from './scoped-store.mjs';

/**
 * Loader Starlight qui ne garde que les pages visibles dans le build courant.
 *
 * Une page écartée n'entre jamais dans la collection : pas de route, pas d'entrée
 * de barre latérale, pas d'indexation Pagefind, pas de sitemap, pas de module MDX
 * compilé. C'est la première barrière contre les fuites (voir scripts/check-leaks.mjs).
 *
 * Espace client (build `client:<id>`) : les pages des modules non souscrits sont écartées,
 * et les pages réservées de clients/<id>/docs/ entrent sous `<langue>/mon-espace/`.
 * Seul le dossier de ce client est lu.
 */
export function audienceDocsLoader() {
	const base = docsLoader();
	return {
		name: 'twake-audience-docs-loader',
		async load(context) {
			const build = currentBuild();
			const clientId = clientIdOf(build);
			const client = clientId ? loadClient(clientId) : undefined;
			const visible = (entry) =>
				isVisible(entry.data?.audience ?? DEFAULT_PAGE_AUDIENCE, build) &&
				(!client || inClientModules(pageModuleKey(entry), client));

			// Le cache de contenu peut provenir d'un autre build (dev puis dev:public) :
			// on purge d'abord les entrées qui ne doivent pas exister ici.
			for (const [id, entry] of context.store.entries()) {
				if (!visible(entry)) context.store.delete(id);
			}

			await base.load({ ...context, store: scopedStore(context.store, { build, visible, clientPages: false }) });

			if (client) {
				const pages = glob({
					base: `${CLIENTS_DIR}/${client.id}/docs`,
					pattern: '**/[^_]*.{md,mdx}',
					generateId: ({ entry, data }) => {
						if (data.audience !== undefined) {
							throw new Error(
								`${CLIENTS_DIR}/${client.id}/docs/${entry} : retirez « audience: » (une page réservée est toujours celle du client).`
							);
						}
						return clientPageId(entry);
					},
				});
				await pages.load({ ...context, store: scopedStore(context.store, { build, visible, clientPages: true }) });
			}
		},
	};
}
```

- [ ] **Step 7: Rubrique « Mon espace » dans le menu**

Dans `astro.config.mjs`, `sidebar`, ajouter en premier élément (un groupe vide est masqué par `src/overrides/Sidebar.astro` dans les autres builds) :

```js
				{ label: 'Mon espace', translations: { en: 'My space' }, items: [{ autogenerate: { directory: 'mon-espace' } }] },
```

- [ ] **Step 8: Pages réservées des deux espaces**

`clients/docaposte/docs/fr/index.mdx` :

```mdx
---
title: Espace Docaposte
description: Les informations réservées aux équipes de Docaposte.
---

Cette page n'est visible que des personnes de Docaposte et des collaborateurs LINAGORA (SENTINELLE-CLIENT-DOCAPOSTE-2c9d).

## Vos interlocuteurs chez LINAGORA

[À COMPLÉTER : interlocuteurs et moyens de contact, à valider avec Docaposte]

## Votre programme

[À COMPLÉTER : périmètre et calendrier du programme mené avec Docaposte]
```

`clients/mauritius-telecom/docs/fr/index.mdx` :

```mdx
---
title: Espace Mauritius Telecom
description: Les informations réservées aux équipes de Mauritius Telecom.
---

Cette page n'est visible que des personnes de Mauritius Telecom et des collaborateurs LINAGORA (SENTINELLE-CLIENT-MAURITIUS-8e41).

## Votre plateforme

[À COMPLÉTER : adresses de la messagerie et de la messagerie instantanée de Mauritius Telecom]

## Support

[À COMPLÉTER : contacts du support et procédure d'escalade, à valider avec Mauritius Telecom]
```

`clients/mauritius-telecom/docs/en/index.mdx` :

```mdx
---
title: Mauritius Telecom space
description: Information reserved for the Mauritius Telecom teams.
---

This page is only visible to Mauritius Telecom staff and LINAGORA employees (SENTINELLE-CLIENT-MAURITIUS-8e41).

## Your platform

[TO BE COMPLETED: addresses of the Mauritius Telecom mail and chat services]

## Support

[TO BE COMPLETED: support contacts and escalation procedure, to be agreed with Mauritius Telecom]
```

- [ ] **Step 9: Construire et vérifier**

Run:
```bash
npm run build:clients
test -f dist/clients/mauritius-telecom/fr/modules/mail/index.html && echo mail
test -f dist/clients/mauritius-telecom/fr/modules/mail/message-absence/index.html && echo action-mail
test ! -e dist/clients/mauritius-telecom/fr/modules/drive && echo "drive absent"
test -f dist/clients/mauritius-telecom/en/mon-espace/index.html && echo "page EN"
test -f dist/clients/docaposte/fr/modules/drive/index.html && echo "drive Docaposte"
test -f dist/clients/docaposte/en/mon-espace/index.html && echo "repli EN Docaposte"
grep -rl SENTINELLE-CLIENT-DOCAPOSTE dist/clients/mauritius-telecom | wc -l
```
Expected: `mail`, `action-mail`, `drive absent`, `page EN`, `drive Docaposte`, `repli EN Docaposte`, puis `0`.

- [ ] **Step 10: Vérifier les autres builds**

Run: `npm test && npm run check && test ! -e dist/public/fr/mon-espace && echo "public sans mon-espace"`
Expected: exit 0 et `public sans mon-espace`.

- [ ] **Step 11: Commit**

```bash
git add src/config/clients.mjs src/config/clients.test.mjs src/plugins/scoped-store.mjs src/plugins/scoped-store.test.mjs src/plugins/audience-loader.mjs astro.config.mjs clients/docaposte/docs clients/mauritius-telecom/docs
git commit -m "Espaces clients : modules non souscrits écartés, pages réservées sous mon-espace/ (Docaposte, Mauritius Telecom)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Blocs `<Client>`

**Files:**
- Modify: `src/plugins/audience-blocks.mjs`, `astro.config.mjs`, `src/content/docs/fr/modules/mail/index.mdx`, `src/content/docs/en/modules/mail/index.mdx`, `src/content/docs/fr/modules/space/index.mdx`
- Create: `src/plugins/audience-blocks.test.mjs`, `src/components/Client.astro`

**Interfaces:**
- Consumes: `BLOCKS`, `blockAudience`, `isVisible` (tâche 3) ; `listClientIds` (tâche 2).
- Produces: `audienceBlocksPlugin(build?: string, clientIds?: string[])` ; composant `<Client id="…">`.

- [ ] **Step 1: Écrire le test**

`src/plugins/audience-blocks.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audienceBlocksPlugin } from './audience-blocks.mjs';

const CLIENTS = ['docaposte', 'mauritius-telecom'];
const element = (name, attributes = []) => ({ type: 'mdxJsxFlowElement', name, attributes, children: [] });
const id = (value) => ({ type: 'mdxJsxAttribute', name: 'id', value });

/** Passe un nœud au plugin ; vrai s'il est retiré. */
function removed(build, node) {
	const visitors = audienceBlocksPlugin(build, CLIENTS)({ source: '', sourceFormat: 'mdx' });
	let gone = false;
	visitors.mdxJsxFlowElement(node, { removeNode: () => (gone = true) });
	return gone;
}

test('<Client id="docaposte"> gardé dans l’espace Docaposte seulement', () => {
	assert.equal(removed('client:docaposte', element('Client', [id('docaposte')])), false);
	for (const build of ['client:mauritius-telecom', 'public', 'interne']) {
		assert.equal(removed(build, element('Client', [id('docaposte')])), true, build);
	}
});

test('<Interne> retiré des espaces clients, gardé dans l’interne', () => {
	assert.equal(removed('client:docaposte', element('Interne')), true);
	assert.equal(removed('interne', element('Interne')), false);
});

test('<Client> sans id littéral ou avec un client inconnu : échec', () => {
	assert.throws(() => removed('public', element('Client')), /attribut id/);
	const expression = { type: 'mdxJsxAttribute', name: 'id', value: { type: 'mdxJsxAttributeValueExpression', value: 'x' } };
	assert.throws(() => removed('public', element('Client', [expression])), /attribut id/);
	assert.throws(() => removed('public', element('Client', [id('gamma')])), /client inconnu/);
});

test('<Client> dans un .md ou importé sous un autre nom : échec', () => {
	const run = (source, sourceFormat) => audienceBlocksPlugin('public', CLIENTS)({ source, sourceFormat });
	assert.throws(() => run('<Client id="docaposte">x</Client>', 'md'), /\.mdx/);
	assert.throws(() => run("import Reserve from '../../components/Client.astro';", 'mdx'), /sous le nom « Client »/);
});

test('les autres composants ne sont pas touchés', () => {
	assert.equal(removed('public', element('Steps')), false);
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test src/plugins/audience-blocks.test.mjs`
Expected: FAIL (le `<Client id="docaposte">` est retiré même dans `client:docaposte`, aucune erreur pour un id inconnu).

- [ ] **Step 3: Réécrire `src/plugins/audience-blocks.mjs`**

```js
import { fileURLToPath } from 'node:url';
import { BLOCKS, blockAudience, currentBuild, isVisible } from '../config/audiences.mjs';
import { listClientIds } from '../config/clients.mjs';

/**
 * Plugin Sätteri (mdast) qui retire les blocs réservés (<Interne>…</Interne>,
 * <Client id="…">…</Client>) que le build courant ne publie pas.
 *
 * Le contenu disparaît avant la compilation : il n'est ni dans le HTML, ni dans
 * la table des matières (titres), ni dans l'index Pagefind, ni dans le JS.
 * Les composants vérifient aussi l'audience, par défense en profondeur.
 *
 * Le build échoue plutôt que de laisser passer un bloc qu'il ne sait pas retirer :
 * composant importé sous un autre nom, bloc écrit dans un fichier .md (où ce n'est
 * que du HTML brut, publié tel quel), <Client> sans id littéral ou d'un client inconnu.
 */
export function audienceBlocksPlugin(build = currentBuild(), clientIds = listClientIds()) {
	const names = Object.keys(BLOCKS);

	return ({ source, sourceFormat, fileURL }) => {
		const file = fileURL ? fileURLToPath(fileURL) : 'document';
		assertCanonicalUsage(source, sourceFormat, file, names);
		const prune = (node, ctx) => {
			if (!names.includes(node.name)) return;
			const id = node.name === 'Client' ? clientIdAttribute(node, file, clientIds) : undefined;
			if (!isVisible(blockAudience(node.name, id), build)) ctx.removeNode(node);
		};
		return {
			name: 'twake-audience-blocks',
			mdxJsxFlowElement: prune,
			mdxJsxTextElement: prune,
		};
	};
}

/** `id` d'un bloc <Client> : chaîne littérale, nom d'un dossier de clients/. */
function clientIdAttribute(node, file, clientIds) {
	const attribute = node.attributes?.find((item) => item.type === 'mdxJsxAttribute' && item.name === 'id');
	if (typeof attribute?.value !== 'string') {
		throw new Error(`${file} : <Client> demande un attribut id="<client>" écrit en toutes lettres.`);
	}
	if (!clientIds.includes(attribute.value)) {
		throw new Error(`${file} : <Client id="${attribute.value}"> : client inconnu (clients : ${clientIds.join(', ') || 'aucun'}).`);
	}
	return attribute.value;
}

function assertCanonicalUsage(source, sourceFormat, file, names) {
	for (const name of names) {
		if (sourceFormat !== 'mdx' && new RegExp(`<${name}[\\s>/]`).test(source)) {
			throw new Error(`${file} : <${name}> n'est possible que dans un fichier .mdx (renommez le fichier).`);
		}
		const imports = source.matchAll(
			new RegExp(`import\\s+([A-Za-z_$][\\w$]*)\\s+from\\s+['"][^'"]*/${name}\\.astro['"]`, 'g')
		);
		for (const [, local] of imports) {
			if (local !== name) {
				throw new Error(`${file} : importez ${name}.astro sous le nom « ${name} » (et non « ${local} »).`);
			}
		}
	}
}
```

- [ ] **Step 4: Vérifier que le test passe**

Run: `node --test src/plugins/audience-blocks.test.mjs && npm test`
Expected: PASS.

- [ ] **Step 5: Composant `src/components/Client.astro`**

```astro
---
/**
 * Passage réservé à un client : <Client id="docaposte">…</Client>, dans une page .mdx commune.
 *
 * Hors de l'espace de ce client, le plugin audience-blocks a déjà retiré le bloc
 * de l'arbre MDX ; la vérification ci-dessous n'est qu'une seconde barrière.
 * Dans l'espace du client, le passage s'affiche sans habillage : c'est son contenu.
 */
import { isVisible } from '../config/audiences.mjs';

interface Props {
	id: string;
}

const visible = isVisible(`client:${Astro.props.id}`, __KB_BUILD__);
---

{visible && <slot />}
```

- [ ] **Step 6: Blocs de démonstration**

`src/content/docs/fr/modules/mail/index.mdx` : ajouter après la ligne `import mobile from './apercu-mobile.png';`

```mdx
import Client from '../../../../../components/Client.astro';
```

et juste avant la ligne `## Aperçu` :

```mdx
<Client id="mauritius-telecom">

**Chez Mauritius Telecom** : [À COMPLÉTER : adresse de la messagerie et consignes propres à Mauritius Telecom] (SENTINELLE-CLIENT-MAURITIUS-8e41).

</Client>

```

`src/content/docs/en/modules/mail/index.mdx` : même import après `import mobile from './apercu-mobile.png';`, et juste avant `## Overview` :

```mdx
<Client id="mauritius-telecom">

**At Mauritius Telecom**: [TO BE COMPLETED: mail address and Mauritius Telecom guidelines] (SENTINELLE-CLIENT-MAURITIUS-8e41).

</Client>

```

`src/content/docs/fr/modules/space/index.mdx` : ajouter après `import Essentiel from '../../../../../components/Essentiel.astro';`

```mdx
import Client from '../../../../../components/Client.astro';
```

et juste avant `## Aperçu` :

```mdx
<Client id="docaposte">

**Chez Docaposte** : [À COMPLÉTER : usage de Twake Space dans les projets menés avec Docaposte] (SENTINELLE-CLIENT-DOCAPOSTE-2c9d).

</Client>

```

- [ ] **Step 7: Passer la liste des clients au plugin**

Dans `astro.config.mjs`, compléter l'import `import { listClientIds, loadClient } from './src/config/clients.mjs';` et remplacer `audienceBlocksPlugin(build)` par `audienceBlocksPlugin(build, listClientIds())`.

- [ ] **Step 8: Construire et vérifier**

Run:
```bash
npm run build:clients
grep -c SENTINELLE-CLIENT-MAURITIUS dist/clients/mauritius-telecom/fr/modules/mail/index.html
grep -c SENTINELLE-CLIENT-DOCAPOSTE dist/clients/docaposte/fr/modules/space/index.html
grep -rl "SENTINELLE-CLIENT-MAURITIUS" dist/clients/docaposte | wc -l
npm run check
grep -rl "SENTINELLE-CLIENT" dist/public dist/interne | wc -l
```
Expected: `1`, `1`, `0`, exit 0 pour `npm run check`, puis `0`.

- [ ] **Step 9: Commit**

```bash
git add src/plugins/audience-blocks.mjs src/plugins/audience-blocks.test.mjs src/components/Client.astro astro.config.mjs src/content/docs/fr/modules/mail/index.mdx src/content/docs/en/modules/mail/index.mdx src/content/docs/fr/modules/space/index.mdx
git commit -m "Espaces clients : blocs <Client id> retirés hors de l'espace du client ; blocs de démonstration (Mail, Space)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Liens écrits dans les pages

**Files:**
- Modify: `scripts/lib/content.mjs`, `astro.config.mjs`
- Create: `src/plugins/internal-links.mjs`, `src/plugins/internal-links.test.mjs`, `scripts/lib/content.test.mjs`

**Interfaces:**
- Consumes: `clientPageId`, `inClientModules`, `CLIENTS_DIR` (tâches 2 et 5) ; `isVisible` (tâche 3) ; `pageModuleKey`.
- Produces: dans `scripts/lib/content.mjs` : `isShown(page, build, client?): boolean`, `listClientPages(id, clientsDir?): Page[]` (audience `client:<id>`, identifiant `<langue>/mon-espace/…`), `publishedIds(build, client?): Set<string>`, `readInvites(id, clientsDir?): { nom, email }[]` ; dans `src/plugins/internal-links.mjs` : `internalLinksPlugin({ base?, published? })`, `localTarget(url)`, `isPublished(target, published)`.

- [ ] **Step 1: Écrire les tests**

`scripts/lib/content.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadClient } from '../../src/config/clients.mjs';
import { listClientPages, publishedIds, readInvites } from './content.mjs';

test('listClientPages : identifiants mon-espace et audience du client', () => {
	const pages = listClientPages('mauritius-telecom');
	assert.deepEqual(pages.map((page) => page.id).sort(), ['en/mon-espace', 'fr/mon-espace']);
	assert.ok(pages.every((page) => page.audience === 'client:mauritius-telecom'));
	assert.deepEqual(listClientPages('inexistant'), []);
});

test('publishedIds : modules souscrits et pages réservées du seul client', () => {
	const ids = publishedIds('client:mauritius-telecom', loadClient('mauritius-telecom'));
	assert.ok(ids.has('fr/modules/mail'));
	assert.ok(ids.has('fr/mon-espace'));
	assert.ok(!ids.has('fr/modules/drive'));
	assert.ok(!ids.has('fr/avant-vente'));
});

test('publishedIds : ni page réservée ni contenu client hors des espaces', () => {
	const ids = publishedIds('public');
	assert.ok(ids.has('fr/modules/drive'));
	assert.ok(![...ids].some((id) => id.includes('mon-espace')));
});

test('readInvites : liste de { nom, email }, vide sans fichier', () => {
	const dir = mkdtempSync(join(tmpdir(), 'kb-invites-'));
	mkdirSync(join(dir, 'exemple'));
	assert.deepEqual(readInvites('exemple', dir), []);
	writeFileSync(join(dir, 'exemple', 'invites.local.yml'), '- { nom: Prénom Nom, email: prenom.nom@exemple.example }\n');
	assert.deepEqual(readInvites('exemple', dir), [{ nom: 'Prénom Nom', email: 'prenom.nom@exemple.example' }]);
	writeFileSync(join(dir, 'exemple', 'invites.local.yml'), '- prenom.nom@exemple.example\n');
	assert.throws(() => readInvites('exemple', dir), /\{ nom, email \}/);
});
```

`src/plugins/internal-links.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { internalLinksPlugin, localTarget } from './internal-links.mjs';

const published = new Set(['fr', 'en', 'fr/modules/mail', 'en/modules/mail', 'fr/modules/drive']);
const link = (url) => ({ type: 'link', url, children: [{ type: 'text', value: 'Drive' }] });

/** Opérations demandées par le plugin sur un lien. */
function run(options, node) {
	const visitors = internalLinksPlugin(options)({ source: '', sourceFormat: 'mdx' });
	const calls = [];
	visitors?.link(node, {
		setProperty: (_, key, value) => calls.push(['set', key, value]),
		replaceNode: (_, value) => calls.push(['replace', value]),
		textContent: () => 'Drive',
	});
	return calls;
}

const client = { base: '/docaposte', published };

test('builds public et interne : aucun traitement', () => {
	assert.equal(internalLinksPlugin({})({ source: '', sourceFormat: 'mdx' }), undefined);
});

test('espace client : préfixe ajouté, ancre conservée', () => {
	assert.deepEqual(run(client, link('/fr/modules/mail/')), [['set', 'url', '/docaposte/fr/modules/mail/']]);
	assert.deepEqual(run(client, link('/fr/modules/mail/#delegation')), [['set', 'url', '/docaposte/fr/modules/mail/#delegation']]);
});

test('repli de langue : /en/modules/drive/ existe par la page française', () => {
	assert.deepEqual(run(client, link('/en/modules/drive/')), [['set', 'url', '/docaposte/en/modules/drive/']]);
});

test('page absente du build : le lien devient du texte', () => {
	assert.deepEqual(run(client, link('/fr/modules/agenda/')), [['replace', { type: 'text', value: 'Drive' }]]);
});

test('liens externes, relatifs et fichiers : ignorés', () => {
	for (const url of ['https://twake.ai/', './apercu.png', '/favicon.png', '/_astro/x.js', '#ancre']) {
		assert.deepEqual(run(client, link(url)), [], url);
	}
});

test('localTarget', () => {
	assert.deepEqual(localTarget('/fr/modules/mail/'), { locale: 'fr', path: 'modules/mail' });
	assert.deepEqual(localTarget('/en'), { locale: 'en', path: '' });
	assert.equal(localTarget('/de/x/'), undefined);
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `node --test scripts/lib/content.test.mjs src/plugins/internal-links.test.mjs`
Expected: FAIL (exports et module manquants).

- [ ] **Step 3: Compléter `scripts/lib/content.mjs`**

Remplacer les imports par :

```js
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { slug as githubSlug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';
import { DEFAULT_PAGE_AUDIENCE, isVisible } from '../../src/config/audiences.mjs';
import { CLIENTS_DIR, clientPageId, inClientModules } from '../../src/config/clients.mjs';
import { pageModuleKey } from '../../src/lib/module-pages.mjs';
```

Ajouter à la fin du fichier :

```js
/** Même règle que src/plugins/audience-loader.mjs : audience publiée, et module souscrit dans un espace client. */
export function isShown(page, build, client) {
	return isVisible(page.audience, build) && (!client || inClientModules(pageModuleKey({ id: page.id, data: page.data }), client));
}

/** Pages réservées d'un client (clients/<id>/docs/) : identifiant `<langue>/mon-espace/…`, audience `client:<id>`. */
export function listClientPages(id, clientsDir = CLIENTS_DIR) {
	const docsDir = join(clientsDir, id, 'docs');
	if (!existsSync(docsDir)) return [];
	return listPages(docsDir).map((page) => ({
		...page,
		id: clientPageId(relative(docsDir, page.path)),
		audience: `client:${id}`,
	}));
}

/** Identifiants des pages publiées par un build (pages réservées du client comprises). */
export function publishedIds(build, client) {
	const pages = [...listPages(), ...(client ? listClientPages(client.id) : [])];
	return new Set(pages.filter((page) => isShown(page, build, client)).map((page) => page.id));
}

/** Personnes invitées d'un client (clients/<id>/invites.local.yml, ignoré par Git) ; [] sans fichier. */
export function readInvites(id, clientsDir = CLIENTS_DIR) {
	const file = join(clientsDir, id, 'invites.local.yml');
	if (!existsSync(file)) return [];
	const list = parseYaml(readFileSync(file, 'utf8')) ?? [];
	if (!Array.isArray(list) || list.some((person) => typeof person?.nom !== 'string' || typeof person?.email !== 'string')) {
		throw new Error(`${file} : liste de { nom, email } attendue.`);
	}
	return list.map(({ nom, email }) => ({ nom, email }));
}
```

- [ ] **Step 4: Écrire `src/plugins/internal-links.mjs`**

```js
import { DEFAULT_LOCALE, LOCALES } from '../config/locales.mjs';

/**
 * Plugin Sätteri (mdast) pour les liens Markdown écrits à la main vers une autre page
 * (`[Drive](/fr/modules/drive/)`).
 *
 * Espace client : le lien reçoit le préfixe `/<id>` ; s'il vise une page absente du build
 * (module non souscrit, page interne), il devient du texte simple.
 * Builds public et interne : aucun traitement (check:links y signale les liens cassés).
 *
 * @param {{ base?: string, published?: Set<string> }} options
 */
export function internalLinksPlugin({ base = '', published } = {}) {
	if (!base) return () => undefined;
	return () => ({
		name: 'twake-internal-links',
		link(node, ctx) {
			const target = localTarget(node.url);
			if (!target) return;
			if (published && !isPublished(target, published)) {
				ctx.replaceNode(node, { type: 'text', value: ctx.textContent(node) });
			} else {
				ctx.setProperty(node, 'url', `${base}${node.url}`);
			}
		},
	});
}

/** `/fr/modules/drive/#x` → `{ locale: 'fr', path: 'modules/drive' }` ; autre adresse → `undefined`. */
export function localTarget(url) {
	const match = /^\/([a-z]{2})(\/[^?#]*)?(?:[?#].*)?$/.exec(url);
	if (!match || !(match[1] in LOCALES)) return undefined;
	return { locale: match[1], path: (match[2] ?? '').split('/').filter(Boolean).join('/') };
}

/** Vrai si la page existe dans le build, dans sa langue ou en repli dans la langue par défaut. */
export function isPublished({ locale, path }, published) {
	const id = (code) => (path ? `${code}/${path}` : code);
	return published.has(id(locale)) || published.has(id(DEFAULT_LOCALE));
}
```

- [ ] **Step 5: Vérifier que les tests passent**

Run: `node --test scripts/lib/content.test.mjs src/plugins/internal-links.test.mjs && npm test`
Expected: PASS.

- [ ] **Step 6: Brancher le plugin**

Dans `astro.config.mjs`, ajouter les imports :

```js
import { internalLinksPlugin } from './src/plugins/internal-links.mjs';
import { publishedIds } from './scripts/lib/content.mjs';
```

et remplacer `mdastPlugins: [audienceBlocksPlugin(build, listClientIds())]` par :

```js
		processor: satteri({
			mdastPlugins: [
				audienceBlocksPlugin(build, listClientIds()),
				// Espace client : liens Markdown préfixés, ou rendus en texte s'ils visent une page absente.
				// La liste des pages est lue au démarrage : en dev, relancer après l'ajout d'une page.
				internalLinksPlugin(client ? { base: `/${client.id}`, published: publishedIds(build, client) } : {}),
			],
		}),
```

- [ ] **Step 7: Construire et vérifier**

Run:
```bash
npm run build:clients
grep -rlE 'href="/(fr|en)/' dist/clients/mauritius-telecom dist/clients/docaposte --include=*.html | wc -l
grep -rc 'href="/docaposte/fr/modules/drive/"' dist/clients/docaposte --include=*.html | grep -v ':0' | head -1
npm run check
```
Expected: `0` (plus aucun lien sans préfixe) ; au moins une page Docaposte qui lie Drive avec le préfixe ; exit 0.

- [ ] **Step 8: Commit**

```bash
git add scripts/lib/content.mjs scripts/lib/content.test.mjs src/plugins/internal-links.mjs src/plugins/internal-links.test.mjs astro.config.mjs
git commit -m "Espaces clients : liens Markdown préfixés, en texte s'ils visent une page absente ; pages publiées et invités lus depuis les sources" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Habillage et adresse de l'instance

**Files:**
- Modify: `src/components/Brand.astro`, `src/components/InternalBanner.astro`, `src/overrides/Header.astro`, `src/components/home/Home.astro`, `src/config/home.ts`, `src/overrides/PageTitle.astro`, `src/content/i18n/fr.json`, `src/content/i18n/en.json`

**Interfaces:**
- Consumes: `BUILD_KIND`, `CLIENT` (tâche 4) ; alias `@client` (tâche 4) ; `localized` de `src/data/modules.ts`.
- Produces: champ facultatif `module` des recherches fréquentes (`POPULAR_SEARCHES`) ; clés `kb.banner.client`, `kb.home.modulesHeadingClient`, `kb.instance.open`.

- [ ] **Step 1: Textes**

`src/content/i18n/fr.json` : après `"kb.banner.after": …,` ajouter `"kb.banner.client": "Espace {{nom}} · connecté via Twake IAM.",` ; après `"kb.home.modulesHeading": …,` ajouter `"kb.home.modulesHeadingClient": "Vos modules",` ; avant `"kb.user.signedIn"` ajouter `"kb.instance.open": "Ouvrir {{produit}}",`.

`src/content/i18n/en.json` : aux mêmes endroits, `"kb.banner.client": "{{nom}} space · signed in with Twake IAM.",`, `"kb.home.modulesHeadingClient": "Your modules",`, `"kb.instance.open": "Open {{produit}}",`.

- [ ] **Step 2: Logo ou nom du client dans `src/components/Brand.astro`**

Remplacer `import { BUILD } from '../config/site';` par `import { BUILD, CLIENT } from '../config/site';` et ajouter après `const height = …;` :

```ts
// Logo du client : seul son dossier est atteignable (alias @client, astro.config.mjs).
const logos = import.meta.glob<{ default: ImageMetadata }>('@client/logo.{svg,png}', { eager: true });
const clientLogo = CLIENT ? Object.values(logos)[0]?.default : undefined;
const clientName = CLIENT ? (CLIENT.nom[locale] ?? CLIENT.nom.fr) : undefined;
```

Après la ligne de la pastille « Collaborateurs », ajouter :

```astro
	{CLIENT && clientLogo && <Image src={clientLogo} alt={clientName} height={height} class="kb-brand__client" loading="eager" />}
	{CLIENT && !clientLogo && <span class="kb-brand__pill">{clientName}</span>}
```

et dans le `<style>` :

```css
	.kb-brand__client {
		margin-left: 4px;
		width: auto;
	}
```

- [ ] **Step 3: Bandeau de l'espace client (`src/components/InternalBanner.astro`)**

```astro
---
/** Bandeau permanent des builds interne et client. */
import Icon from './Icon.astro';
import { CLIENT } from '../config/site';
const t = Astro.locals.t;
const locale = Astro.locals.starlightRoute.locale ?? 'fr';
---

<div class="kb-banner">
	<div class="kb-banner__inner">
		<Icon name="shield" size={15} class="kb-banner__icon" />
		<p>
			{
				CLIENT ? (
					t('kb.banner.client', { nom: CLIENT.nom[locale] ?? CLIENT.nom.fr })
				) : (
					<Fragment>
						{t('kb.banner.before')} <strong>{t('kb.banner.strong')}</strong>{' '}{t('kb.banner.after')}
					</Fragment>
				)
			}
		</p>
	</div>
</div>
```

(le `<style>` existant ne change pas.)

- [ ] **Step 4: En-tête (`src/overrides/Header.astro`)**

Remplacer `import { BUILD } from '../config/site';` par `import { BUILD, BUILD_KIND } from '../config/site';`, puis :
- `const showSearchField = !isHome || BUILD === 'interne';` → `const showSearchField = !isHome || BUILD_KIND !== 'public';`
- `{BUILD === 'interne' && <InternalBanner />}` → `{BUILD_KIND !== 'public' && <InternalBanner />}`
- `{BUILD === 'interne' && <UserAvatar />}` → `{BUILD_KIND !== 'public' && <UserAvatar />}`

(le bouton « Espace collaborateurs » reste réservé à `BUILD === 'public'`.)

- [ ] **Step 5: Recherches fréquentes rattachées à un module (`src/config/home.ts`)**

Remplacer le type et les données de `POPULAR_SEARCHES` par :

```ts
/** Recherches fréquentes : libellé, requête, module concerné (masquée si sa page n'est pas dans le build). */
export const POPULAR_SEARCHES: Record<string, { label: string; query: string; module?: string }[]> = {
	fr: [
		{ label: 'Déléguer sa boîte mail', query: 'délégation', module: 'mail' },
		{ label: 'Synchroniser l’agenda avec Outlook', query: 'Outlook', module: 'agenda' },
		{ label: 'Compte rendu IA d’une visio', query: 'compte rendu', module: 'visio' },
		{ label: 'Migrer depuis Exchange', query: 'Exchange' },
	],
	en: [
		{ label: 'Delegate a mailbox', query: 'delegate', module: 'mail' },
		{ label: 'Sync your calendar with Outlook', query: 'Outlook', module: 'agenda' },
		{ label: 'AI meeting minutes', query: 'minutes', module: 'visio' },
		{ label: 'Migrate from Exchange', query: 'Exchange' },
	],
};
```

- [ ] **Step 6: Accueil (`src/components/home/Home.astro`)**

Ajouter l'import `import { BUILD_KIND, CLIENT } from '../../config/site';`. Remplacer :

```ts
const searches = POPULAR_SEARCHES[locale] ?? POPULAR_SEARCHES.fr ?? [];
```

par :

```ts
const moduleKeys = new Set(modules.map((entry) => entry.module.key));
const searches = (POPULAR_SEARCHES[locale] ?? POPULAR_SEARCHES.fr ?? []).filter(
	(search) => !search.module || moduleKeys.has(search.module)
);
// Message d'accueil de l'espace client (clients/<id>/client.yml).
const welcome = CLIENT?.accueil ? (CLIENT.accueil[locale] ?? CLIENT.accueil.fr) : undefined;
```

Après `<p class="kb-hero__lead">{t('kb.home.lead')}</p>`, ajouter :

```astro
			{welcome && <p class="kb-hero__welcome">{welcome}</p>}
```

Remplacer `{t('kb.home.modulesHeading')}` par `{t(BUILD_KIND === 'client' ? 'kb.home.modulesHeadingClient' : 'kb.home.modulesHeading')}`. Dans le `<style>`, après la règle `.kb-hero__lead { … }` :

```css
	.kb-hero__welcome {
		margin: 0;
		font-size: 17px;
		font-weight: 600;
		color: #fff;
		max-width: 640px;
	}
```

- [ ] **Step 7: Bouton vers l'instance (`src/overrides/PageTitle.astro`)**

Remplacer `import { getModule } from '../data/modules';` par `import { getModule, localized } from '../data/modules';` et `import { BUILD } from '../config/site';` par `import { BUILD, CLIENT } from '../config/site';`. Après `const module = getModule(entry.data.module);`, ajouter :

```ts
// Espace client : adresse de l'instance du client pour ce module (clients/<id>/client.yml).
const instanceUrl = module ? CLIENT?.instance[module.key] : undefined;
```

Après la ligne `{module?.bientot && <p class="kb-bientot">…</p>}`, ajouter :

```astro
	{instanceUrl && module && (
		<a class="kb-button-navy kb-title__instance" href={instanceUrl}>
			{t('kb.instance.open', { produit: localized(module.product, locale) })}
			<Icon name="arrow-right" size={16} />
		</a>
	)}
```

et dans le `<style>` :

```css
	.kb-title__instance {
		align-self: flex-start;
		margin-top: 8px;
	}
```

- [ ] **Step 8: Vérifier l'habillage complet avec une configuration temporaire (non commitée)**

Run:
```bash
cp clients/mauritius-telecom/client.yml /tmp/kb-client.yml.bak
printf '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="24"><rect width="96" height="24" fill="#888"/></svg>\n' > clients/mauritius-telecom/logo.svg
printf 'logo: logo.svg\ninstance:\n  mail: https://mail.instance.example\n' >> clients/mauritius-telecom/client.yml
npm run build:clients -- mauritius-telecom
grep -c 'Ouvrir Twake Mail' dist/clients/mauritius-telecom/fr/modules/mail/index.html
grep -c 'alt="Mauritius Telecom"' dist/clients/mauritius-telecom/fr/index.html
cp /tmp/kb-client.yml.bak clients/mauritius-telecom/client.yml && rm clients/mauritius-telecom/logo.svg
git status --short clients/
```
Expected: `1`, un nombre ≥ 1, et `git status` sans modification sous `clients/`.

- [ ] **Step 9: Relecture visuelle**

Run: `npm run build:clients && KB_CLIENT=mauritius-telecom npx astro preview --port 4322 --host 127.0.0.1`
(tunnel : `ssh -L 4322:localhost:4322 <user>@<vps>`, puis `http://localhost:4322/mauritius-telecom/fr/`.)
Expected, à l'écran (ordinateur et mobile) : bandeau « Espace Mauritius Telecom · connecté via Twake IAM. », nom « Mauritius Telecom » dans l'en-tête, message d'accueil sous l'introduction, grille « Vos modules » avec Mail, Chat et IA seulement, recherche fréquente « Déléguer sa boîte mail » présente, « Synchroniser l'agenda avec Outlook » absente, entrée « Mon espace » dans la navigation. Arrêter l'aperçu avec `npx astro preview stop` si besoin.

- [ ] **Step 10: Vérifier les autres builds**

Run: `npm run check`
Expected: exit 0 ; l'accueil public et l'interne sont inchangés (bandeau interne d'origine, pas de message d'accueil).

- [ ] **Step 11: Commit**

```bash
git add src/components/Brand.astro src/components/InternalBanner.astro src/overrides/Header.astro src/components/home/Home.astro src/config/home.ts src/overrides/PageTitle.astro src/content/i18n/fr.json src/content/i18n/en.json
git commit -m "Espaces clients : habillage (nom ou logo, bandeau, message d'accueil, « Vos modules »), recherches fréquentes par module, bouton vers l'instance" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Test de fuite et liens étendus

**Files:**
- Modify: `scripts/check-leaks.mjs` (réécrit), `scripts/check-links.mjs` (réécrit), `package.json`, `deploy/Dockerfile:31`

**Interfaces:**
- Consumes: `blockAudience`, `clientIdOf`, `isVisible`, `audiencesOf` (tâche 3) ; `listClientIds`, `loadClient`, `CLIENTS_DIR` (tâche 2) ; `listPages`, `listClientPages`, `isShown`, `readInvites`, `walk`, `DOCS_DIR` (tâche 7) ; `DEFAULT_LOCALE`.
- Produces: `node scripts/check-leaks.mjs [dossier] [build]` et `node scripts/check-leaks.mjs --clients` ; `node scripts/check-links.mjs <dossier> [--base /<id>]` et `node scripts/check-links.mjs --clients`.

- [ ] **Step 1: Réécrire `scripts/check-leaks.mjs`**

```js
#!/usr/bin/env node
// Test de fuite (critère d'acceptation n° 1, voir docs/SPEC.md § 10 ; espaces clients :
// docs/superpowers/specs/2026-11-21-espaces-clients-design.md).
//
// Usage : node scripts/check-leaks.mjs [dossier du build] [build]   (défaut : dist/public, public)
//         node scripts/check-leaks.mjs --clients                     (chaque dist/clients/<id>/)
//
// Échoue (code 1) si un build contient :
//   1. une sentinelle d'une audience qu'il ne publie pas (HTML, JS, JSON, sitemap, index Pagefind
//      décompressé…), ou ne contient pas la sentinelle de ses propres contenus réservés ;
//   2. une page réservée à une autre audience ou d'un module non souscrit, ou un lien vers elle ;
//   3. une phrase d'un bloc réservé (<Interne>, <Client>) ou d'une page réservée d'un autre client ;
//   4. le nom ou le logo d'un autre client, ou l'adresse d'une personne invitée (invites.local.yml).

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { audiencesOf, blockAudience, clientIdOf, isVisible } from '../src/config/audiences.mjs';
import { CLIENTS_DIR, listClientIds, loadClient } from '../src/config/clients.mjs';
import { DEFAULT_LOCALE } from '../src/config/locales.mjs';
import { DOCS_DIR, isShown, listClientPages, listPages, readInvites, walk } from './lib/content.mjs';

/** Sentinelles : chaîne → audience de la page et du bloc réservés qui la portent. */
const SENTINELS = {
	'SENTINELLE-INTERNE-7f3a': 'interne',
	'SENTINELLE-CLIENT-DOCAPOSTE-2c9d': 'client:docaposte',
	'SENTINELLE-CLIENT-MAURITIUS-8e41': 'client:mauritius-telecom',
};
const MIN_FRAGMENT_LENGTH = 24;
const BLOCK_PATTERN = /<(Interne|Client)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;

// --- Sources ---------------------------------------------------------------

const clients = listClientIds().map((id) => loadClient(id));
const commonPages = listPages();
const clientPages = clients.flatMap((client) => listClientPages(client.id));
const allPages = [...commonPages, ...clientPages];
const locales = readdirSync(DOCS_DIR).filter((name) => statSync(join(DOCS_DIR, name)).isDirectory());
const blocks = commonPages.flatMap((page) =>
	[...page.body.matchAll(BLOCK_PATTERN)].map(([, name, attributes = '', inner]) => ({
		page,
		audience: blockAudience(name, /\bid="([^"]+)"/.exec(attributes)?.[1]),
		inner,
	}))
);
const invites = clients.flatMap((client) => readInvites(client.id)).map((person) => person.email);

// Garde-fou : un test qui ne teste rien doit échouer.
const guard = [];
for (const [sentinel, audience] of Object.entries(SENTINELS)) {
	if (!allPages.some((page) => page.audience === audience && page.body.includes(sentinel))) {
		guard.push(`Sentinelle ${sentinel} absente de toute page d'audience ${audience} : test inopérant.`);
	}
	if (!blocks.some((block) => block.audience === audience && block.inner.includes(sentinel))) {
		guard.push(`Sentinelle ${sentinel} absente de tout bloc réservé d'audience ${audience} : test inopérant.`);
	}
}
if (guard.length > 0) fail('sources', guard);

// --- Builds ----------------------------------------------------------------

if (process.argv[2] === '--clients') {
	const ids = clients.map((client) => client.id).filter((id) => existsSync(join('dist/clients', id)));
	if (ids.length === 0) fail('--clients', ['Aucun espace client dans dist/clients/ : lancez d’abord npm run build:clients.']);
	for (const id of ids) report(`client:${id}`, checkBuild(join('dist/clients', id), `client:${id}`));
} else {
	const build = process.argv[3] ?? 'public';
	report(build, checkBuild(process.argv[2] ?? 'dist/public', build));
}

function checkBuild(distDir, build) {
	audiencesOf(build); // échoue sur un build inconnu
	if (!existsSync(distDir)) return { problems: [`Dossier introuvable : ${distDir}. Lancez d'abord le build.`] };
	const client = clients.find((item) => item.id === clientIdOf(build));
	if (clientIdOf(build) && !client) return { problems: [`Client inconnu : ${clientIdOf(build)}`] };
	const problems = [];

	const visiblePages = allPages.filter((page) => isShown(page, build, client));
	// Pages servies : les pages visibles, et leur repli (Starlight) dans les langues sans traduction.
	const servedIds = new Set(
		visiblePages.flatMap(({ id }) => {
			const [locale, ...rest] = id.split('/');
			return locale === DEFAULT_LOCALE ? locales.map((other) => [other, ...rest].join('/')) : [id];
		})
	);
	const hiddenIds = new Set(
		allPages
			.filter((page) => !isShown(page, build, client))
			.flatMap(({ id }) => {
				const [locale, ...rest] = id.split('/');
				if (!locales.includes(locale)) return [id];
				return locales.map((other) => [other, ...rest].join('/'));
			})
			.filter((id) => !servedIds.has(id))
	);

	// Phrases réservées : blocs cachés des pages publiées, pages réservées des autres clients
	// (sauf les lignes qui figurent aussi dans le contenu publié du build).
	const hiddenBlock = (block) => !isVisible(block.audience, build);
	const visibleText = normalize(
		visiblePages
			.map((page) => page.body.replace(BLOCK_PATTERN, (whole, name, attributes = '') =>
				isVisible(blockAudience(name, /\bid="([^"]+)"/.exec(attributes)?.[1]), build) ? whole : ''))
			.map((body) => body.split('\n').map(stripMarkdown).join('\n'))
			.join('\n')
	);
	const fragments = [
		...blocks.filter((block) => servedIds.has(block.page.id) && hiddenBlock(block)).flatMap((block) => toFragments(block.inner, block.page.path)),
		...clientPages
			.filter((page) => !isVisible(page.audience, build))
			.flatMap((page) => toFragments(page.body, page.path))
			.filter((fragment) => !visibleText.includes(fragment.text)),
	];

	const otherClients = clients.filter((other) => other.id !== client?.id);
	const names = [...new Set(otherClients.flatMap((other) => Object.values(other.nom)))].filter((name) => name.length >= 3);
	const logoHashes = new Map(
		otherClients.filter((other) => other.logo).map((other) => [sha256(readFileSync(join(CLIENTS_DIR, other.id, other.logo))), other.id])
	);
	const forbidden = Object.entries(SENTINELS).filter(([, audience]) => !isVisible(audience, build)).map(([sentinel]) => sentinel);
	const required = Object.entries(SENTINELS).filter(([, audience]) => isVisible(audience, build)).map(([sentinel]) => sentinel);

	const files = walk(distDir);
	for (const id of hiddenIds) {
		const pageFile = join(distDir, id, 'index.html');
		if (existsSync(pageFile)) problems.push(`Page cachée construite : ${relative('.', pageFile)}`);
	}
	// Fichiers PowerPoint (gabarit, diapos fixes, présentations) : seulement dans le build interne.
	if (!isVisible('interne', build)) {
		for (const file of files.filter((path) => path.endsWith('.pptx'))) problems.push(`Fichier PowerPoint dans le build ${build} : ${relative('.', file)}`);
	}
	// Pages de test : jamais dans le sitemap, quel que soit le build.
	for (const file of files.filter((path) => /sitemap.*\.xml$/.test(path))) {
		if (readFileSync(file, 'utf8').includes('/_tests/')) problems.push(`Page de test listée dans ${relative('.', file)}`);
	}

	const hiddenUrlPatterns = [...hiddenIds].flatMap((id) => [`/${id}/`, `/${id}"`, `/${id}#`, `/${id}<`]);
	const found = new Set();
	for (const file of files) {
		const where = relative('.', file);
		const buffer = readFileSync(file);
		if (logoHashes.has(sha256(buffer))) problems.push(`Logo du client ${logoHashes.get(sha256(buffer))} dans ${where}`);
		for (const text of readTexts(buffer)) {
			for (const sentinel of required) if (text.includes(sentinel)) found.add(sentinel);
			for (const sentinel of forbidden) if (text.includes(sentinel)) problems.push(`Sentinelle ${sentinel} trouvée dans ${where}`);
			for (const pattern of hiddenUrlPatterns) if (text.includes(pattern)) problems.push(`Lien vers une page cachée (${pattern}) dans ${where}`);
			for (const email of invites) if (text.includes(email)) problems.push(`Adresse d'une personne invitée dans ${where}`);
			const plain = normalize(file.endsWith('.html') ? htmlToText(text) : text);
			for (const name of names) if (plain.includes(name)) problems.push(`Nom du client « ${name} » dans ${where}`);
			for (const fragment of fragments) {
				if (plain.includes(fragment.text)) problems.push(`Texte réservé de ${fragment.page} trouvé dans ${where} : « ${fragment.text} »`);
			}
		}
	}
	for (const sentinel of required) {
		if (!found.has(sentinel)) problems.push(`Sentinelle ${sentinel} absente du build : le contenu réservé n'a pas été publié.`);
	}

	return { problems, stats: `${files.length} fichiers analysés, ${hiddenIds.size} URL de pages cachées, ${fragments.length} phrases réservées, ${forbidden.length} sentinelle(s) interdite(s)` };
}

function report(build, { problems, stats }) {
	if (problems.length > 0) {
		console.error(`check:leaks ÉCHEC (${build})`);
		for (const message of [...new Set(problems)]) console.error(`  - ${message}`);
		process.exitCode = 1;
	} else {
		console.log(`check:leaks OK (${build}) — ${stats}.`);
	}
}

// --- Utilitaires -----------------------------------------------------------

function toFragments(markdown, page) {
	return markdown
		.split('\n')
		.map(stripMarkdown)
		.map(normalize)
		.filter((line) => line.length >= MIN_FRAGMENT_LENGTH)
		.map((text) => ({ text, page }));
}

function sha256(buffer) {
	return createHash('sha256').update(buffer).digest('hex');
}

/** Contenu texte d'un fichier, et sa version décompressée s'il est en gzip (index Pagefind). */
function readTexts(buffer) {
	const texts = [buffer.toString('utf8')];
	if (buffer[0] === 0x1f && buffer[1] === 0x8b) {
		try {
			texts.push(gunzipSync(buffer).toString('utf8'));
		} catch {
			// Pas du gzip valide : le texte brut suffit.
		}
	}
	return texts;
}

function stripMarkdown(line) {
	return line
		.replace(/^\s*(#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s*)/, '')
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_`]/g, '')
		.trim();
}

function htmlToText(html) {
	return html
		.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<[^>]+>/g, '')
		.replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
		.replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
		.replace(/&nbsp;/g, ' ')
		.replace(/&quot;/g, '"')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');
}

/** Neutralise la typographie (guillemets, espaces insécables…) pour comparer source et HTML. */
function normalize(text) {
	return text
		.replace(/[‘’ʼ]/g, "'")
		.replace(/[“”«»]/g, '"')
		.replace(/…/g, '...')
		.replace(/[–—]/g, '-')
		.replace(/[  \s]+/g, ' ')
		.trim();
}

function fail(what, messages) {
	console.error(`check:leaks ÉCHEC (${what})`);
	for (const message of messages) console.error(`  - ${message}`);
	process.exit(1);
}
```

- [ ] **Step 2: Réécrire `scripts/check-links.mjs`**

```js
#!/usr/bin/env node
// Liens internes cassés dans un build statique.
//
// Usage : node scripts/check-links.mjs <dossier du build> [--base /<id>]
//         node scripts/check-links.mjs --clients   (chaque dist/clients/<id>/, préfixe /<id>)
// Vérifie chaque href/src interne des pages HTML (liens absolus « /… » et relatifs). Avec un
// préfixe, un lien absolu qui sort du préfixe est cassé (il ne mènerait pas dans l'espace).

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, posix } from 'node:path';

// Adresses servies par le proxy d'authentification (oauth2-proxy), pas par le site statique.
const PROXY_PREFIXES = ['/oauth2/'];

const walk = (dir) =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});

const targets =
	process.argv[2] === '--clients'
		? (existsSync('dist/clients') ? readdirSync('dist/clients') : [])
				.filter((name) => !name.startsWith('_') && statSync(join('dist/clients', name)).isDirectory())
				.map((id) => ({ distDir: join('dist/clients', id), base: `/${id}` }))
		: [{ distDir: process.argv[2], base: process.argv[3] === '--base' ? process.argv[4] : '' }];

if (targets.length === 0) {
	console.error('check:links : aucun espace client dans dist/clients/. Lancez d’abord npm run build:clients.');
	process.exit(1);
}

for (const { distDir, base } of targets) {
	if (!distDir || !existsSync(distDir)) {
		console.error(`check:links : dossier introuvable (${distDir}). Lancez d'abord le build.`);
		process.exit(1);
	}
	const { pages, broken } = checkLinks(distDir, base);
	if (broken.length > 0) {
		console.error(`check:links ÉCHEC — ${broken.length} lien(s) cassé(s) :`);
		for (const line of [...new Set(broken)]) console.error(`  - ${line}`);
		process.exitCode = 1;
	} else {
		console.log(`check:links OK — ${pages} pages analysées (${distDir}${base ? `, préfixe ${base}` : ''}).`);
	}
}

function checkLinks(distDir, base) {
	const pages = walk(distDir).filter((path) => path.endsWith('.html'));
	const broken = [];
	for (const file of pages) {
		const html = readFileSync(file, 'utf8');
		const pageUrl = `${base}/` + relative(distDir, file).split(/[\\/]/).join('/').replace(/index\.html$/, '');
		for (const [, , link] of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
			if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(link)) continue; // externe, protocole ou ancre
			const path = decodeURI(link.split(/[?#]/)[0]);
			if (!path) continue;
			const target = path.startsWith('/') ? path : posix.join(posix.dirname(pageUrl + 'x'), path);
			if (PROXY_PREFIXES.some((prefix) => target.startsWith(prefix))) continue;
			const local = !base ? target : target === base || target.startsWith(`${base}/`) ? target.slice(base.length) || '/' : undefined;
			if (local === undefined || !resolves(distDir, local)) broken.push(`${relative('.', file)} → ${link}`);
		}
	}
	return { pages: pages.length, broken };
}

function resolves(distDir, urlPath) {
	const local = join(distDir, urlPath);
	if (urlPath.endsWith('/')) return existsSync(join(local, 'index.html'));
	return (
		(existsSync(local) && statSync(local).isFile()) ||
		existsSync(join(local, 'index.html')) ||
		existsSync(`${local}.html`)
	);
}
```

- [ ] **Step 3: Commandes**

Dans `package.json`, `scripts` :

```json
    "check:leaks": "npm run build:public && node scripts/check-leaks.mjs dist/public public && npm run build:clients && node scripts/check-leaks.mjs --clients",
    "check:links": "node scripts/check-links.mjs dist/public && node scripts/check-links.mjs dist/interne && node scripts/check-links.mjs --clients",
    "check": "npm test && npm run check:images && astro check && npm run check:leaks && npm run build:interne && node scripts/check-leaks.mjs dist/interne interne && npm run check:links",
```

Dans `deploy/Dockerfile`, l'image publique ne construit pas les espaces clients : remplacer `public) npm run check:leaks ;;` par `public) npm run build:public && node scripts/check-leaks.mjs dist/public public ;;`.

- [ ] **Step 4: Vérifier que le contrôle détecte une fuite (essai, non commité)**

Run:
```bash
npm run build:clients -- docaposte
echo '<p>SENTINELLE-CLIENT-MAURITIUS-8e41</p>' > dist/clients/docaposte/essai-fuite.html
node scripts/check-leaks.mjs dist/clients/docaposte client:docaposte; echo "exit=$?"
rm dist/clients/docaposte/essai-fuite.html
echo '<a href="/fr/modules/mail/">x</a>' > dist/clients/docaposte/essai-lien.html
node scripts/check-links.mjs dist/clients/docaposte --base /docaposte; echo "exit=$?"
rm dist/clients/docaposte/essai-lien.html
```
Expected: `check:leaks ÉCHEC (client:docaposte)` avec « Sentinelle SENTINELLE-CLIENT-MAURITIUS-8e41 trouvée », `exit=1` ; puis `check:links ÉCHEC` sur `essai-lien.html → /fr/modules/mail/` (hors préfixe), `exit=1`.

- [ ] **Step 5: Vérification complète**

Run: `npm run check`
Expected: exit 0 ; `check:leaks OK (public)`, `check:leaks OK (client:docaposte)`, `check:leaks OK (client:mauritius-telecom)`, `check:leaks OK (interne)`, `check:links OK` pour public, interne et les deux espaces.

- [ ] **Step 6: Commit**

```bash
git add scripts/check-leaks.mjs scripts/check-links.mjs package.json deploy/Dockerfile
git commit -m "Contrôles : test de fuite et liens étendus aux espaces clients (sentinelles par audience, noms, logos, invités, préfixe)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Configuration nginx générée

**Files:**
- Create: `scripts/lib/nginx-clients.mjs`, `scripts/lib/nginx-clients.test.mjs`, `deploy/nginx/clients.conf`
- Modify: `scripts/build-clients.mjs`

**Interfaces:**
- Consumes: `loadClients` (tâche 2) ; `scripts/csp.mjs <dossier> --nginx`.
- Produces: `groupPattern(group): string` ; `accessMaps(clients, staffGroup): string` (niveau `http`) ; `accessLocations(clients): string` (niveau `server`) ; `spacesPage(clients): string` ; `refusalPage(publicSiteUrl): string` ; dossier `dist/clients-config/` (`conf.d/default.conf`, `conf.d/acces-maps.conf`, `snippets/{espaces,csp,robots,hsts,security-headers}.conf`) ; pages `dist/clients/_espaces/index.html`, `dist/clients/_refus/index.html`.

- [ ] **Step 1: Écrire le test**

`scripts/lib/nginx-clients.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accessLocations, accessMaps, groupPattern, refusalPage, spacesPage } from './nginx-clients.mjs';

/** Traduit l'expression nginx (« "~…" ») en RegExp JavaScript (même syntaxe PCRE pour ces motifs). */
const asRegExp = (pattern) => new RegExp(pattern.replace(/^"~/, '').replace(/"$/, ''));

const clients = [
	{ id: 'docaposte', nom: { fr: 'Docaposte' }, groupe: 'docaposte' },
	{ id: 'mauritius-telecom', nom: { fr: 'Mauritius Telecom' }, groupe: 'mauritius-telecom' },
];

test('groupPattern : seul l’élément entier de la liste correspond', () => {
	const docaposte = asRegExp(groupPattern('docaposte'));
	assert.ok(docaposte.test('docaposte'));
	assert.ok(docaposte.test('linagora,docaposte'));
	assert.ok(docaposte.test('docaposte, linagora'));
	assert.ok(!docaposte.test('docaposte-rh'));
	assert.ok(!docaposte.test('pre-docaposte'));
	const dotted = asRegExp(groupPattern('groupe.fr'));
	assert.ok(dotted.test('groupe.fr'));
	assert.ok(!dotted.test('groupeXfr'));
});

test('accessMaps : une variable par client, ouverte au groupe LINAGORA', () => {
	const conf = accessMaps(clients, 'linagora');
	assert.match(conf, /map \$http_x_forwarded_groups \$kb_staff \{/);
	assert.match(conf, /map \$http_x_forwarded_groups \$kb_client_mauritius_telecom \{\n {4}default \$kb_staff;/);
	assert.ok(conf.includes(`${groupPattern('docaposte')} 1;`));
});

test('accessMaps : une personne de deux clients arrive sur le premier par ordre alphabétique', () => {
	const conf = accessMaps([...clients].reverse(), 'linagora');
	const home = conf.slice(conf.indexOf('$kb_home'));
	assert.ok(home.indexOf('/docaposte/fr/') < home.indexOf('/mauritius-telecom/fr/'));
});

test('accessLocations : refus sans le groupe, arrivée, liste réservée à LINAGORA', () => {
	const conf = accessLocations(clients);
	assert.match(conf, /location \/docaposte\/ \{\n {4}if \(\$kb_client_docaposte = 0\) \{ return 403; \}/);
	assert.match(conf, /location \/_espaces\/ \{\n {4}if \(\$kb_staff = 0\) \{ return 403; \}/);
	assert.match(conf, /location = \/ \{/);
});

test('pages communes : liste des espaces et refus sans nom de client', () => {
	assert.match(spacesPage(clients), /href="\/mauritius-telecom\/fr\/">Mauritius Telecom</);
	const refusal = refusalPage('https://academy.example');
	assert.ok(!refusal.includes('Docaposte') && !refusal.includes('Mauritius'));
	assert.match(refusal, /href="https:\/\/academy\.example\/fr\/"/);
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test scripts/lib/nginx-clients.test.mjs`
Expected: FAIL, module introuvable.

- [ ] **Step 3: Écrire `scripts/lib/nginx-clients.mjs`**

```js
// Configuration nginx des espaces clients, générée depuis les client.yml
// (docs/superpowers/specs/2026-11-21-espaces-clients-design.md § 3).
//
// L'accès se décide sur l'en-tête X-Forwarded-Groups (groupes séparés par des virgules), posé
// par oauth2-proxy, ou par le simulateur de SSO en démonstration. nginx n'est joignable que par
// ce proxy, qui retire tout en-tête de ce nom envoyé par le navigateur.

const HEADER = '# Généré par scripts/build-clients.mjs à partir des client.yml : ne pas modifier.';

/** Expression nginx (map) qui reconnaît `group` comme élément entier de la liste. */
export function groupPattern(group) {
	return `"~(^|,)\\s*${group.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(,|$)"`;
}

const variable = (id) => `$kb_client_${id.replaceAll('-', '_')}`;
const byId = (clients) => [...clients].sort((a, b) => a.id.localeCompare(b.id));

/** Niveau http : accès du groupe LINAGORA, une variable d'accès par client (1 = autorisé), page d'arrivée. */
export function accessMaps(clients, staffGroup) {
	const lines = [HEADER, 'map $http_x_forwarded_groups $kb_staff {', '    default 0;', `    ${groupPattern(staffGroup)} 1;`, '}'];
	for (const client of byId(clients)) {
		lines.push(`map $http_x_forwarded_groups ${variable(client.id)} {`, '    default $kb_staff;', `    ${groupPattern(client.groupe)} 1;`, '}');
	}
	// Première règle qui correspond : ordre alphabétique des identifiants, stable d'un build à l'autre.
	lines.push('map $http_x_forwarded_groups $kb_home {', '    default "";');
	for (const client of byId(clients)) lines.push(`    ${groupPattern(client.groupe)} /${client.id}/fr/;`);
	lines.push('}');
	return `${lines.join('\n')}\n`;
}

/** Niveau server : arrivée sur /, liste des espaces (LINAGORA), un emplacement par client. */
export function accessLocations(clients) {
	const lines = [
		HEADER,
		'location = / {',
		'    if ($kb_staff) { return 302 /_espaces/; }',
		'    if ($kb_home) { return 302 $kb_home; }',
		'    return 403;',
		'}',
		'location /_espaces/ {',
		'    if ($kb_staff = 0) { return 403; }',
		'    include /etc/nginx/snippets/security-headers.conf;',
		'    add_header Cache-Control "no-cache" always;',
		'    try_files $uri $uri/index.html =404;',
		'}',
	];
	for (const client of byId(clients)) {
		lines.push(
			`location /${client.id}/ {`,
			`    if (${variable(client.id)} = 0) { return 403; }`,
			'    include /etc/nginx/snippets/security-headers.conf;',
			'    add_header Cache-Control "no-cache" always;',
			'    try_files $uri $uri/ $uri.html =404;',
			'}'
		);
	}
	return `${lines.join('\n')}\n`;
}

const escape = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

const page = (title, body) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<style>
body { margin: 0; font-family: system-ui, sans-serif; background: #f6f7fb; color: #0a204a; }
main { max-width: 640px; margin: 64px auto; padding: 0 16px; }
a { color: #0a204a; font-weight: 600; }
li { margin: 12px 0; font-size: 18px; }
</style>
</head>
<body><main>${body}</main></body>
</html>
`;

/** Liste des espaces, servie au seul groupe LINAGORA. */
export function spacesPage(clients) {
	const items = byId(clients).map((client) => `<li><a href="/${client.id}/fr/">${escape(client.nom.fr)}</a></li>`).join('\n');
	return page('Espaces clients · Twake Academy', `<h1>Espaces clients</h1>\n<ul>\n${items}\n</ul>`);
}

/** Page de refus (403) : aucun nom de client. */
export function refusalPage(publicSiteUrl) {
	const home = escape(new URL('/fr/', publicSiteUrl).href);
	return page(
		'Accès refusé · Twake Academy',
		`<h1>Vous n'avez pas accès à cet espace</h1>
<p>Votre compte n'est rattaché à aucun espace client de Twake Academy, ou pas à celui-ci.</p>
<p lang="en">Your account has no access to this space.</p>
<p><a href="${home}">Twake Academy, site public</a></p>`
	);
}
```

- [ ] **Step 4: Vérifier que le test passe**

Run: `node --test scripts/lib/nginx-clients.test.mjs`
Expected: PASS.

- [ ] **Step 5: Serveur nginx des espaces (`deploy/nginx/clients.conf`)**

```nginx
# Espaces clients (prototype) : un dossier par client sous /<id>/, accès selon le groupe
# (en-tête X-Forwarded-Groups posé par oauth2-proxy). Règles générées par scripts/build-clients.mjs.

server {
    listen 8080;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    absolute_redirect off;
    server_tokens off;
    charset utf-8;

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/css application/javascript application/json image/svg+xml text/xml application/xml application/wasm;

    error_page 403 /_refus/index.html;

    location = /_refus/index.html {
        internal;
        include /etc/nginx/snippets/security-headers.conf;
    }

    include /etc/nginx/snippets/espaces.conf;

    location / {
        return 404;
    }
}
```

- [ ] **Step 6: Générer la configuration dans `scripts/build-clients.mjs`**

Ajouter aux imports :

```js
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { accessLocations, accessMaps, refusalPage, spacesPage } from './lib/nginx-clients.mjs';
```

et à la fin du fichier :

```js
// Configuration nginx et pages communes (toujours pour tous les clients).
const CONFIG = 'dist/clients-config';
const staffGroup = process.env.CLIENTS_STAFF_GROUP || 'linagora';
const publicSiteUrl = process.env.PUBLIC_SITE_URL || 'https://academy.twake.example';
mkdirSync(join(CONFIG, 'conf.d'), { recursive: true });
mkdirSync(join(CONFIG, 'snippets'), { recursive: true });
copyFileSync('deploy/nginx/clients.conf', join(CONFIG, 'conf.d', 'default.conf'));
writeFileSync(join(CONFIG, 'conf.d', 'acces-maps.conf'), accessMaps(clients, staffGroup));
writeFileSync(join(CONFIG, 'snippets', 'espaces.conf'), accessLocations(clients));
copyFileSync('deploy/nginx/security-headers.conf', join(CONFIG, 'snippets', 'security-headers.conf'));
writeFileSync(join(CONFIG, 'snippets', 'robots.conf'), 'add_header X-Robots-Tag "noindex, nofollow" always;\n');
writeFileSync(join(CONFIG, 'snippets', 'hsts.conf'), '# HSTS posé par le proxy TLS.\n');
mkdirSync('dist/clients/_espaces', { recursive: true });
writeFileSync('dist/clients/_espaces/index.html', spacesPage(clients));
mkdirSync('dist/clients/_refus', { recursive: true });
writeFileSync('dist/clients/_refus/index.html', refusalPage(publicSiteUrl));
const csp = spawnSync('node', ['scripts/csp.mjs', 'dist/clients', '--nginx'], { encoding: 'utf8' });
if (csp.status !== 0) {
	console.error(csp.stderr);
	process.exit(1);
}
writeFileSync(join(CONFIG, 'snippets', 'csp.conf'), csp.stdout);
console.log(`\nConfiguration nginx des espaces : ${CONFIG}/`);
```

- [ ] **Step 7: Vérifier la syntaxe avec le vrai nginx**

Run:
```bash
npm run build:clients
${KB_DOCKER:-docker} run --rm -v "$PWD/dist/clients-config/conf.d:/etc/nginx/conf.d:ro" -v "$PWD/dist/clients-config/snippets:/etc/nginx/snippets:ro" -v "$PWD/dist/clients:/usr/share/nginx/html:ro" nginxinc/nginx-unprivileged:1.30.6-alpine nginx -t
```
(sur le VPS : `KB_DOCKER="sudo docker"` devant la commande.)
Expected: `nginx: configuration file /etc/nginx/nginx.conf test is successful`.

- [ ] **Step 8: Commit**

```bash
git add scripts/lib/nginx-clients.mjs scripts/lib/nginx-clients.test.mjs deploy/nginx/clients.conf scripts/build-clients.mjs
git commit -m "Espaces clients : configuration nginx générée (accès par groupe, arrivée, liste LINAGORA, refus)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Simulateur de SSO et démonstration Docker

**Files:**
- Create: `scripts/lib/personas.mjs`, `scripts/simulateur-sso.mjs`, `scripts/simulateur-sso.test.mjs`, `deploy/docker-compose.clients-demo.yml`
- Modify: `scripts/build-clients.mjs`
- Local (jamais commité) : `clients/docaposte/invites.local.yml`, `clients/mauritius-telecom/invites.local.yml`

**Interfaces:**
- Consumes: `readInvites` (tâche 7) ; `loadClients` (tâche 2).
- Produces: `personas(clients, staffGroup, invitesOf?): { cle, nom, organisation, email, groupes }[]` ; `createSimulator({ upstream, personas }): http.Server` ; fichier `dist/clients-config/personas.json`.

- [ ] **Step 1: Écrire le test**

`scripts/simulateur-sso.test.mjs` :

```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { personas } from './lib/personas.mjs';
import { createSimulator } from './simulateur-sso.mjs';

const clients = [{ id: 'docaposte', nom: { fr: 'Docaposte' }, groupe: 'docaposte' }];
const people = personas(clients, 'linagora', () => [{ nom: 'Prénom Nom', email: 'prenom.nom@exemple.example' }]);

let upstream, simulator, base, received;
before(async () => {
	upstream = createServer((req, res) => {
		received = req.headers;
		res.end('ok');
	}).listen(0);
	simulator = createSimulator({ upstream: `http://127.0.0.1:${upstream.address().port}`, personas: people }).listen(0);
	base = `http://127.0.0.1:${simulator.address().port}`;
});
after(() => {
	upstream.close();
	simulator.close();
});

const get = (path, persona, headers = {}) =>
	fetch(base + path, { redirect: 'manual', headers: { ...(persona ? { Cookie: `kb_persona=${persona}` } : {}), ...headers } });

test('personas : générique par client, invités, LINAGORA, inconnu', () => {
	assert.deepEqual(people.map((person) => person.cle), ['docaposte', 'docaposte-1', 'linagora', 'inconnu']);
	assert.deepEqual(people[1].groupes, ['docaposte']);
	assert.deepEqual(people.at(-1).groupes, []);
});

test('sans cookie : redirection vers la page de connexion', async () => {
	const response = await get('/docaposte/fr/');
	assert.equal(response.status, 302);
	assert.equal(response.headers.get('location'), '/oauth2/sign_in');
});

test('choix d’une personne : cookie posé', async () => {
	const response = await get('/oauth2/start?persona=docaposte-1');
	assert.equal(response.status, 302);
	assert.match(response.headers.get('set-cookie'), /kb_persona=docaposte-1/);
});

test('en-têtes forgés par le navigateur remplacés par ceux de la personne', async () => {
	const response = await get('/docaposte/fr/', 'docaposte-1', { 'X-Forwarded-Groups': 'linagora', 'X-Forwarded-Email': 'pirate@example.org' });
	assert.equal(response.status, 200);
	assert.equal(received['x-forwarded-groups'], 'docaposte');
	assert.equal(received['x-forwarded-email'], 'prenom.nom@exemple.example');
});

test('personne inconnue : aucun groupe transmis', async () => {
	await get('/docaposte/fr/', 'inconnu', { 'X-Forwarded-Groups': 'docaposte' });
	assert.equal(received['x-forwarded-groups'], undefined);
});

test('userinfo pour l’avatar', async () => {
	assert.equal((await get('/oauth2/userinfo')).status, 401);
	const user = await (await get('/oauth2/userinfo', 'docaposte-1')).json();
	assert.equal(user.email, 'prenom.nom@exemple.example');
	assert.equal(user.preferredUsername, 'Prénom Nom');
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test scripts/simulateur-sso.test.mjs`
Expected: FAIL, modules introuvables.

- [ ] **Step 3: Écrire `scripts/lib/personas.mjs`**

```js
// Personnes proposées par le simulateur de SSO (prototype, jamais en production).
import { readInvites } from './content.mjs';

/** Une personne générique par client, ses personnes invitées, un collaborateur LINAGORA, une personne inconnue. */
export function personas(clients, staffGroup, invitesOf = readInvites) {
	return [
		...clients.flatMap((client) => [
			{ cle: client.id, nom: `Personne de ${client.nom.fr}`, organisation: client.nom.fr, email: `demo@${client.id}.example`, groupes: [client.groupe] },
			...invitesOf(client.id).map((person, index) => ({
				cle: `${client.id}-${index + 1}`,
				nom: person.nom,
				organisation: client.nom.fr,
				email: person.email,
				groupes: [client.groupe],
			})),
		]),
		{ cle: 'linagora', nom: 'Collaborateur LINAGORA', organisation: 'LINAGORA', email: 'demo@linagora.example', groupes: [staffGroup] },
		{ cle: 'inconnu', nom: 'Personne inconnue', organisation: 'aucun espace', email: 'inconnu@example.org', groupes: [] },
	];
}
```

- [ ] **Step 4: Écrire `scripts/simulateur-sso.mjs`**

```js
#!/usr/bin/env node
// PROTOTYPE — simulateur de SSO pour la démonstration des espaces clients
// (docs/superpowers/specs/2026-11-21-espaces-clients-design.md § 3).
// Il fait confiance à un simple cookie : jamais dans une image ni en production.
//
// Usage : node scripts/simulateur-sso.mjs
//   KB_UPSTREAM (défaut http://127.0.0.1:8080), KB_PORT (4330), KB_PERSONAS (dist/clients-config/personas.json)
import { createServer, request } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const COOKIE = 'kb_persona';

export function createSimulator({ upstream, personas }) {
	const byKey = new Map(personas.map((persona) => [persona.cle, persona]));
	const target = new URL(upstream);

	return createServer((req, res) => {
		const url = new URL(req.url, 'http://simulateur');
		const persona = byKey.get(readCookie(req.headers.cookie));

		if (url.pathname === '/oauth2/sign_in') return send(res, 200, signInPage(personas), 'text/html; charset=utf-8');
		if (url.pathname === '/oauth2/start') {
			const chosen = byKey.get(url.searchParams.get('persona') ?? '');
			if (!chosen) return send(res, 400, 'Personne inconnue.', 'text/plain; charset=utf-8');
			res.writeHead(302, { Location: '/', 'Set-Cookie': `${COOKIE}=${encodeURIComponent(chosen.cle)}; Path=/; HttpOnly; SameSite=Lax` });
			return res.end();
		}
		if (url.pathname === '/oauth2/sign_out') {
			res.writeHead(302, { Location: '/oauth2/sign_in', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` });
			return res.end();
		}
		if (url.pathname === '/oauth2/userinfo') {
			if (!persona) return send(res, 401, '{}', 'application/json');
			const user = { email: persona.email, user: persona.email, preferredUsername: persona.nom, groups: persona.groupes };
			return send(res, 200, JSON.stringify(user), 'application/json');
		}
		if (!persona) {
			res.writeHead(302, { Location: '/oauth2/sign_in' });
			return res.end();
		}

		// Aucun en-tête d'identité venu du navigateur ne passe : seuls ceux de la personne choisie.
		const headers = Object.fromEntries(
			Object.entries(req.headers).filter(([name]) => !name.startsWith('x-forwarded-') && !name.startsWith('x-auth-request-'))
		);
		headers.host = target.host;
		headers['x-forwarded-email'] = persona.email;
		headers['x-forwarded-user'] = persona.email;
		headers['x-forwarded-preferred-username'] = encodeURIComponent(persona.nom);
		if (persona.groupes.length > 0) headers['x-forwarded-groups'] = persona.groupes.join(',');

		const proxied = request({ hostname: target.hostname, port: target.port, path: req.url, method: req.method, headers }, (upstreamRes) => {
			res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
			upstreamRes.pipe(res);
		});
		proxied.on('error', () => send(res, 502, 'nginx injoignable.', 'text/plain; charset=utf-8'));
		req.pipe(proxied);
	});
}

function readCookie(header = '') {
	const pair = header.split(';').map((part) => part.trim().split('=')).find(([name]) => name === COOKIE);
	return pair ? decodeURIComponent(pair[1] ?? '') : undefined;
}

function send(res, status, body, type) {
	res.writeHead(status, { 'Content-Type': type });
	res.end(body);
}

const escape = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

function signInPage(personas) {
	const items = personas
		.map((persona) => `<li><a href="/oauth2/start?persona=${encodeURIComponent(persona.cle)}">${escape(persona.nom)}</a> · ${escape(persona.organisation)}</li>`)
		.join('\n');
	return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Se connecter en tant que… · simulateur (prototype)</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#f6f7fb;color:#0a204a}main{max-width:640px;margin:64px auto;padding:0 16px}li{margin:14px 0;font-size:18px}a{color:#0a204a;font-weight:600}</style>
</head><body><main>
<h1>Se connecter en tant que…</h1>
<p>Simulateur de SSO du prototype des espaces clients : aucune authentification réelle.</p>
<ul>
${items}
</ul>
</main></body></html>
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const personas = JSON.parse(readFileSync(process.env.KB_PERSONAS ?? 'dist/clients-config/personas.json', 'utf8'));
	const port = Number(process.env.KB_PORT ?? 4330);
	createSimulator({ upstream: process.env.KB_UPSTREAM ?? 'http://127.0.0.1:8080', personas }).listen(port, '0.0.0.0', () => {
		console.log(`Simulateur de SSO (prototype) : http://127.0.0.1:${port}/oauth2/sign_in`);
	});
}
```

Note : `x-forwarded-preferred-username` est encodé (les en-têtes HTTP n'acceptent pas les lettres accentuées) ; l'avatar lit le nom par `/oauth2/userinfo`, non par cet en-tête.

- [ ] **Step 5: Vérifier que le test passe**

Run: `node --test scripts/simulateur-sso.test.mjs && npm test`
Expected: PASS.

- [ ] **Step 6: Écrire les personnes dans `scripts/build-clients.mjs`**

Ajouter l'import `import { personas } from './lib/personas.mjs';` et, avant le dernier `console.log` :

```js
// Personnes du simulateur de SSO (démonstration) ; contient les adresses des invités : dist/ n'est pas versionné.
writeFileSync(join(CONFIG, 'personas.json'), `${JSON.stringify(personas(clients, staffGroup), null, 2)}\n`);
```

- [ ] **Step 7: Démonstration Docker (`deploy/docker-compose.clients-demo.yml`)**

```yaml
# PROTOTYPE — démonstration locale des espaces clients : simulateur de SSO devant le nginx de production.
#
#   npm run build:clients
#   docker compose -f deploy/docker-compose.clients-demo.yml up -d     (sur le VPS : sudo docker compose …)
#   → http://127.0.0.1:4330/   (VPS : ssh -L 4330:localhost:4330 <user>@<vps>)
#   docker compose -f deploy/docker-compose.clients-demo.yml down
#
# nginx n'est que sur le réseau interne : seul le simulateur est joignable, comme oauth2-proxy en production.

name: twake-academy-clients-demo

services:
  web:
    image: nginxinc/nginx-unprivileged:1.30.6-alpine
    read_only: true
    tmpfs:
      - /tmp
    volumes:
      - ../dist/clients-config/conf.d:/etc/nginx/conf.d:ro
      - ../dist/clients-config/snippets:/etc/nginx/snippets:ro
      - ../dist/clients:/usr/share/nginx/html:ro
    networks: [interne]

  sso:
    image: node:24.22.1-alpine
    command: ["node", "/app/simulateur-sso.mjs"]
    environment:
      KB_UPSTREAM: http://web:8080
      KB_PORT: "4330"
      KB_PERSONAS: /app/personas.json
    volumes:
      - ../scripts/simulateur-sso.mjs:/app/simulateur-sso.mjs:ro
      - ../dist/clients-config/personas.json:/app/personas.json:ro
    ports:
      - "127.0.0.1:4330:4330"
    networks: [interne, sortie]
    depends_on: [web]

networks:
  interne:
    internal: true
  sortie: {}
```

- [ ] **Step 8: Personnes invitées (fichiers locaux, jamais commités)**

Créer `clients/docaposte/invites.local.yml` et `clients/mauritius-telecom/invites.local.yml` au format :

```yaml
- { nom: Prénom Nom, email: adresse@domaine }
```

avec les personnes invitées listées hors de Git (quatre pour Docaposte, une pour Mauritius Telecom). Les adresses sont fournies par le contrôleur de l'exécution (conversation du 2026-11-21, relevées dans la messagerie de Michel) : ne jamais les recopier dans ce plan, dans un fichier versionné ni dans un message de commit.

Run: `git status --short clients/ && npm run build:clients && node -e "const p=require('./dist/clients-config/personas.json'); console.log(p.length, p.map(x=>x.cle).join(' '))"`
Expected: `git status` ne liste aucun `invites.local.yml` ; `9 docaposte docaposte-1 docaposte-2 docaposte-3 docaposte-4 mauritius-telecom mauritius-telecom-1 linagora inconnu`.

- [ ] **Step 9: Lancer la démonstration**

Run:
```bash
${KB_DOCKER:-docker} compose -f deploy/docker-compose.clients-demo.yml up -d
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4330/oauth2/sign_in
```
Expected: `200`. Dans le navigateur (tunnel `ssh -L 4330:localhost:4330 <user>@<vps>`), dérouler le scénario de la spécification (§ 3, « Espaces du prototype »), puis :

Run: `${KB_DOCKER:-docker} compose -f deploy/docker-compose.clients-demo.yml down`

- [ ] **Step 10: Vérifier les autres builds**

Run: `npm run check`
Expected: exit 0 (le test de fuite vérifie aussi qu'aucune adresse d'invité n'est dans un build).

- [ ] **Step 11: Commit**

```bash
git add scripts/lib/personas.mjs scripts/simulateur-sso.mjs scripts/simulateur-sso.test.mjs scripts/build-clients.mjs deploy/docker-compose.clients-demo.yml
git status --short | grep invites && echo "STOP : un fichier d'invités est indexé" || true
git commit -m "Espaces clients : simulateur de SSO (prototype) et démonstration Docker devant le nginx de production" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Contrôle d'accès

**Files:**
- Create: `scripts/check-acces-clients.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: `deploy/docker-compose.clients-demo.yml`, `dist/clients-config/personas.json` (tâche 11), configuration nginx (tâche 10).
- Produces: `npm run check:acces-clients` (Docker requis ; `KB_DOCKER="sudo docker"` sur le VPS).

- [ ] **Step 1: Écrire `scripts/check-acces-clients.mjs`**

```js
#!/usr/bin/env node
// Contrôle d'accès des espaces clients (prototype) : lance le simulateur de SSO et nginx
// (deploy/docker-compose.clients-demo.yml), puis vérifie les codes de réponse.
// Demande Docker et un `npm run build:clients` préalable : hors de `npm run check`.
//
// Usage : npm run check:acces-clients      (VPS : KB_DOCKER="sudo docker" npm run check:acces-clients)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DOCKER = (process.env.KB_DOCKER ?? 'docker').split(' ');
const COMPOSE = ['compose', '-f', 'deploy/docker-compose.clients-demo.yml'];
const BASE = 'http://127.0.0.1:4330';
const M = 'mauritius-telecom';
const D = 'docaposte';

const docker = (...args) => spawnSync(DOCKER[0], [...DOCKER.slice(1), ...COMPOSE, ...args], { stdio: 'inherit' });

if (!existsSync('dist/clients-config/personas.json') || !existsSync(join('dist/clients', D)) || !existsSync(join('dist/clients', M))) {
	console.error('check:acces-clients : lancez d’abord npm run build:clients.');
	process.exit(1);
}
const asset = readdirSync(join('dist/clients', D, '_astro')).find((name) => /\.(js|css)$/.test(name));

if (docker('up', '-d').status !== 0) {
	console.error('check:acces-clients : docker compose up a échoué.');
	process.exit(1);
}

const problems = [];
try {
	await waitFor(`${BASE}/oauth2/sign_in`);
	const expect = async (persona, path, status, { location, headers = {} } = {}) => {
		const response = await fetch(BASE + path, {
			redirect: 'manual',
			headers: { ...(persona ? { Cookie: `kb_persona=${persona}` } : {}), ...headers },
		});
		const where = response.headers.get('location');
		if (response.status !== status || (location && where !== location)) {
			problems.push(
				`${persona ?? 'anonyme'} ${path} : attendu ${status}${location ? ` → ${location}` : ''}, obtenu ${response.status}${where ? ` → ${where}` : ''}`
			);
		}
	};

	await expect(undefined, `/${M}/fr/`, 302, { location: '/oauth2/sign_in' });
	await expect(M, `/${M}/fr/`, 200);
	await expect(M, `/${M}/fr/mon-espace/`, 200);
	await expect(M, `/${D}/fr/`, 403);
	await expect(M, `/${D}/_astro/${asset}`, 403);
	await expect(M, `/${D}/pagefind/pagefind.js`, 403);
	await expect(M, '/_espaces/', 403);
	await expect(M, '/', 302, { location: `/${M}/fr/` });
	await expect(M, `/${D}/fr/`, 403, { headers: { 'X-Forwarded-Groups': `${D},linagora` } });
	await expect(D, `/${D}/fr/`, 200);
	await expect(D, `/${M}/fr/`, 403);
	await expect('linagora', `/${M}/fr/`, 200);
	await expect('linagora', `/${D}/fr/`, 200);
	await expect('linagora', '/_espaces/', 200);
	await expect('linagora', '/', 302, { location: '/_espaces/' });
	await expect('inconnu', `/${M}/fr/`, 403);
	await expect('inconnu', '/', 403);
} finally {
	docker('down');
}

if (problems.length > 0) {
	console.error(`check:acces-clients ÉCHEC — ${problems.length} réponse(s) inattendue(s) :`);
	for (const problem of problems) console.error(`  - ${problem}`);
	process.exit(1);
}
console.log('check:acces-clients OK — 17 réponses conformes.');

async function waitFor(url, timeoutMs = 30_000) {
	const end = Date.now() + timeoutMs;
	while (Date.now() < end) {
		try {
			if ((await fetch(url)).ok) return;
		} catch {
			// pas encore prêt
		}
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	throw new Error(`${url} injoignable après ${timeoutMs / 1000} s.`);
}
```

- [ ] **Step 2: Commande**

Dans `package.json`, `scripts`, après `"check:links"` : `"check:acces-clients": "node scripts/check-acces-clients.mjs",`

- [ ] **Step 3: Lancer le contrôle**

Run: `npm run build:clients && KB_DOCKER="sudo docker" npm run check:acces-clients`
Expected: `check:acces-clients OK — 17 réponses conformes.` (sans sudo hors du VPS : `npm run check:acces-clients`).

- [ ] **Step 4: Commit**

```bash
git add scripts/check-acces-clients.mjs package.json
git commit -m "Espaces clients : contrôle d'accès sous Docker (npm run check:acces-clients)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Décision, documentation et vérification finale

**Files:**
- Modify: `docs/DECISIONS.md`, `README.md`

- [ ] **Step 1: Décision**

Ajouter à la fin de `docs/DECISIONS.md` :

```markdown
- **Espaces clients (prototype)** — Michel (2026-11-21) : zone authentifiée par client, contenu limité aux modules souscrits, contenu réservé ; espaces Docaposte et Mauritius Telecom. — Un build statique par client (`KB_CLIENT`, audience `client:<id>`, `dist/clients/<id>/` sous `/<id>/`), dossier `clients/<id>/` (configuration, pages réservées), blocs `<Client id>` ; nginx décide l'accès sur `X-Forwarded-Groups` (règles générées par `npm run build:clients`) ; simulateur de SSO pour la démonstration, jamais en production. Personnes invitées dans `invites.local.yml`, hors de Git. — Même garantie que l'interne : ce qui n'est pas destiné au client n'existe pas dans son build. Conception : `docs/superpowers/specs/2026-11-21-espaces-clients-design.md`.
```

- [ ] **Step 2: Mode d'emploi du prototype**

Ajouter à la fin de `README.md` :

```markdown
## Espaces clients (prototype)

Un espace par dossier `clients/<id>/` (voir `docs/superpowers/specs/2026-11-21-espaces-clients-design.md`) :

- `npm run build:clients` construit chaque espace dans `dist/clients/<id>/` et la configuration nginx dans `dist/clients-config/` ;
- `KB_CLIENT=<id> npm run dev` prévisualise un espace ;
- `docker compose -f deploy/docker-compose.clients-demo.yml up -d` lance la démonstration (simulateur de SSO sur `http://127.0.0.1:4330/`) ;
- `npm run check:acces-clients` vérifie les accès (Docker ; `KB_DOCKER="sudo docker"` si Docker demande sudo).

Les personnes invitées d'un espace se listent dans `clients/<id>/invites.local.yml`, jamais versionné.
```

- [ ] **Step 3: Vérification finale**

Run:
```bash
npm run check
npm run build:clients && KB_DOCKER="sudo docker" npm run check:acces-clients
git status --short
```
Expected: `npm run check` exit 0 (fuite OK pour public, interne, docaposte, mauritius-telecom ; liens OK partout) ; `check:acces-clients OK` ; `git status` ne montre que `docs/DECISIONS.md` et `README.md`.

- [ ] **Step 4: Commit**

```bash
git add docs/DECISIONS.md README.md
git commit -m "Espaces clients : décision et mode d'emploi du prototype" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
