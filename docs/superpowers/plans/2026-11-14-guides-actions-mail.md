# Guides par action, pilote Mail — plan de mise en œuvre

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** produire, avec une chaîne rejouable, la page « Activer un message d'absence » de Twake Mail en français et en anglais, avec ses captures et ses vidéos (sans voix, puis avec voix de synthèse).

**Architecture :** le site gagne une grille d'actions par module, le rattachement d'une page action à son module par son dossier, et un contrôle des métadonnées d'images. Un dossier `studio/`, hors des builds, contient la chaîne de production : un scénario YAML par action, rejoué par Playwright dans un Chromium affiché sur un écran virtuel (Xvfb), filmé par ffmpeg, monté par HyperFrames, avec une voix Gradium en option. Les secrets (profil du navigateur, clés) restent dans `~/.config/twake-academy-studio/`.

**Tech Stack :** Astro 7 + Starlight 0.43 (existant), Node 24, `node:test`, Playwright, Xvfb, x11vnc, ffmpeg, HyperFrames (CLI `hyperframes`), GSAP, API REST Gradium, sharp, yaml.

**Spec :** `docs/superpowers/specs/2026-11-14-guides-actions-mail-design.md`

## Global Constraints

- Node ≥ 22.23.4 (VPS : 24.22.1) ; gestionnaire de paquets npm ; dépendances épinglées en version exacte dans `studio/` (`--save-exact`).
- Aucun média dans `public/` ; captures à côté de leur page, dans `src/content/docs/<langue>/modules/<module>/<action>/`.
- Rien n'est inventé : libellés de l'interface relevés à l'écran, mot pour mot ; une information manquante s'écrit `[À COMPLÉTER]`.
- Une page action ne porte **pas** le champ `module`.
- `studio/` n'entre dans aucun build et n'ajoute aucune dépendance au `package.json` du site.
- Secrets uniquement dans `~/.config/twake-academy-studio/` (dossier 700, fichiers 600) ; jamais affichés dans le chat, jamais commités.
- Compte réel `mmaudet@linagora.com` : aucun envoi de mail à un tiers ; chaque scénario a une remise en état qui s'exécute même en cas d'échec ; toute modification du compte est montrée à Michel avant le premier tournage.
- Webmail : `https://mail-ng.linagora.com/` (version TypeScript à DOM). Jamais `mail.linagora.com` (Flutter).
- Écran 1920×1080, 30 i/s ; vidéo MP4 1080p ; pas de musique.
- Validation de Michel avant tout commit de captures et tout téléversement.
- Fin de chaque tâche du site : `npm run build:public && npm run build:interne` passent. Commits en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Pas de push.

## Review Focus

1. **Échec au milieu d'un tournage** (cible introuvable, Ctrl+C, plantage de ffmpeg) : la remise en état s'exécute quand même, et un échec de la remise en état est signalé en gros, avec un code de sortie distinct (2). Tests : tâche 7.
2. **Session SSO expirée** : le tournage s'arrête avant toute action, avec un message qui dit de relancer `npm run login`, au lieu de filmer la page du SSO. Test : tâche 6.
3. **Cible présente plusieurs fois ou masquée** (deux boutons « Enregistrer ») : le script échoue clairement sur l'ambiguïté plutôt que de cliquer au hasard ; une zone de masquage absente de l'écran courant est ignorée sans erreur. Tests : tâche 7.
4. **Traduction anglaise absente** : la grille d'actions et la vidéothèque retombent sur la page française, sans doublon. Test : tâche 1.
5. **Texte de voix plus long que la durée prévue** : l'étape dure au moins la voix plus une marge, et les sous-titres ne se chevauchent pas. Tests : tâches 7 (durées) et 11 (sous-titres).

---

## Structure des fichiers

**Site (existant, modifié ou ajouté)**

| Fichier | Rôle |
|---|---|
| `src/lib/module-pages.mjs` (créé) | Fonctions pures : module d'un chemin, pages d'action d'un module (repli FR) |
| `src/lib/module-pages.test.mjs` (créé) | Tests `node:test` |
| `src/lib/videos.ts` (modifié) | Module d'une vidéo déduit du dossier si la page n'a pas `module` |
| `src/components/ModuleActions.astro` (créé) | Grille « Que voulez-vous faire ? » |
| `src/styles/theme.css` (modifié) | Habillage des captures dans `<Steps>` |
| `scripts/check-images.mjs` + `scripts/check-images.test.mjs` (créés) | Refus des images avec EXIF/XMP/IPTC |
| `package.json` (modifié) | Scripts `test`, `check:images`, ajout à `check` |
| `src/content/docs/{fr,en}/modules/mail/message-absence/` (créé) | Page action et captures |
| `src/content/docs/{fr,en}/modules/mail/index.mdx` (modifié) | Grille d'actions ; vidéo déplacée |

**Studio (créé)**

| Fichier | Rôle |
|---|---|
| `studio/package.json`, `studio/.gitignore`, `studio/README.md` | Projet séparé, commandes |
| `studio/lib/config.mjs` | Chemins, écran, dossier des secrets |
| `studio/lib/scenario.mjs` | Lecture, validation, localisation d'un scénario |
| `studio/lib/geometry.mjs` | Trajet du curseur, recadrage des captures, zoom |
| `studio/lib/overlay.mjs` | Script injecté : curseur, ondes de clic, masques flous, encadré |
| `studio/lib/display.mjs` | Xvfb et x11vnc |
| `studio/lib/browser.mjs` | Chromium persistant, contrôle de session |
| `studio/lib/runner.mjs` | Exécution d'un scénario (répétition, captures, film), repères, remise en état |
| `studio/lib/recorder.mjs` | Enregistrement ffmpeg x11grab |
| `studio/lib/timeline.mjs` | Chronologie du montage et sous-titres WebVTT |
| `studio/lib/composition.mjs` | HTML HyperFrames du montage |
| `studio/lib/gradium.mjs` | Client REST Gradium (synthèse, clonage) |
| `studio/lib/voice.mjs` | Voix d'un scénario : synthèse avec cache, durées |
| `studio/bin/login.mjs`, `explorer.mjs`, `tournage.mjs`, `montage.mjs`, `voix.mjs` | Commandes |
| `studio/scenarios/mail/message-absence.yml` | Scénario du pilote |
| `studio/compositions/assets/` | Logo, polices copiées au montage |
| `studio/test/*.test.mjs`, `studio/test/fixtures/` | Tests unitaires et d'intégration |

---

### Task 1 : rattacher une page action à son module

**Files :**
- Create : `src/lib/module-pages.mjs`, `src/lib/module-pages.test.mjs`
- Modify : `src/lib/videos.ts` (fonctions `toVideo` et `allVideos`), `package.json` (scripts)

**Interfaces :**
- Produces : `splitId(id: string) → { locale, path }` ; `moduleKeyOfPath(path: string) → string | undefined` ; `pageModuleKey(page: { id, data: { module? } }) → string | undefined` ; `moduleActionPages(pages: Iterable<{ id, data }>, locale: string, moduleKey: string) → { path: string, page }[]`

- [ ] **Step 1 : écrire le test qui échoue**

```js
// src/lib/module-pages.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleActionPages, moduleKeyOfPath, pageModuleKey, splitId } from './module-pages.mjs';

const page = (id, data = {}) => ({ id, data: { sidebar: {}, ...data } });

test('splitId sépare la langue du chemin', () => {
	assert.deepEqual(splitId('fr/modules/mail/message-absence'), { locale: 'fr', path: 'modules/mail/message-absence' });
	assert.deepEqual(splitId('en'), { locale: 'en', path: '' });
});

test('moduleKeyOfPath lit le dossier modules/<clé>/', () => {
	assert.equal(moduleKeyOfPath('modules/mail/message-absence'), 'mail');
	assert.equal(moduleKeyOfPath('modules/mail'), 'mail');
	assert.equal(moduleKeyOfPath('modules'), undefined);
	assert.equal(moduleKeyOfPath('guides/mail'), undefined);
});

test('pageModuleKey : frontmatter d’abord, dossier ensuite', () => {
	assert.equal(pageModuleKey(page('fr/modules/mail', { module: 'mail' })), 'mail');
	assert.equal(pageModuleKey(page('fr/modules/mail/message-absence')), 'mail');
	assert.equal(pageModuleKey(page('fr/guides/demarrer')), undefined);
});

test('moduleActionPages : pages du dossier sauf la page du module, triées par ordre', () => {
	const pages = [
		page('fr/modules/mail', { module: 'mail' }),
		page('fr/modules/mail/signatures', { sidebar: { order: 3 } }),
		page('fr/modules/mail/message-absence', { sidebar: { order: 5 } }),
		page('fr/modules/mail/delegation', { sidebar: { order: 1 } }),
		page('fr/modules/drive/partager', {}),
	];
	assert.deepEqual(
		moduleActionPages(pages, 'fr', 'mail').map((a) => a.path),
		['modules/mail/delegation', 'modules/mail/signatures', 'modules/mail/message-absence']
	);
});

test('moduleActionPages : traduction si elle existe, sinon page française, sans doublon', () => {
	const pages = [
		page('en/modules/mail/delegation', { title: 'Delegate' }),
		page('fr/modules/mail/delegation', { title: 'Déléguer' }),
		page('fr/modules/mail/message-absence', { title: 'Absence' }),
	];
	const titles = moduleActionPages(pages, 'en', 'mail').map((a) => a.page.data.title);
	assert.deepEqual(titles.sort(), ['Absence', 'Delegate']);
});
```

- [ ] **Step 2 : vérifier qu'il échoue**

Run : `node --test src/lib/module-pages.test.mjs`
Expected : FAIL, `Cannot find module '…/module-pages.mjs'`.

- [ ] **Step 3 : implémenter**

```js
// src/lib/module-pages.mjs
// Rattachement des pages aux modules, sans dépendance à Astro (testable avec node --test).
// Une page action vit dans modules/<clé>/ et ne porte pas `module` : ce champ désigne la page du module.
import { DEFAULT_LOCALE, LOCALES } from '../config/locales.mjs';

/** `fr/modules/mail/message-absence` → `{ locale: 'fr', path: 'modules/mail/message-absence' }`. */
export function splitId(id) {
	const [first = '', ...rest] = id.split('/');
	return first in LOCALES ? { locale: first, path: rest.join('/') } : { locale: DEFAULT_LOCALE, path: id };
}

/** Clé du module d'un chemin `modules/<clé>[/…]`. */
export function moduleKeyOfPath(path) {
	return /^modules\/([^/]+)(?:\/|$)/.exec(path)?.[1];
}

/** Module d'une page : son frontmatter, sinon le dossier où elle est rangée. */
export function pageModuleKey(page) {
	return page.data.module ?? moduleKeyOfPath(splitId(page.id).path);
}

/**
 * Pages d'action d'un module dans une langue (repli sur la langue par défaut),
 * hors page du module, triées par `sidebar.order` puis par chemin.
 */
export function moduleActionPages(pages, locale, moduleKey) {
	const byPath = new Map();
	for (const page of pages) {
		const { locale: pageLocale, path } = splitId(page.id);
		if (moduleKeyOfPath(path) !== moduleKey || path === `modules/${moduleKey}`) continue;
		if (pageLocale === locale || (pageLocale === DEFAULT_LOCALE && !byPath.has(path))) byPath.set(path, page);
	}
	return [...byPath.entries()]
		.sort(([pathA, a], [pathB, b]) => (a.data.sidebar?.order ?? 0) - (b.data.sidebar?.order ?? 0) || pathA.localeCompare(pathB))
		.map(([path, page]) => ({ path, page }));
}
```

- [ ] **Step 4 : vérifier que les tests passent**

Run : `node --test src/lib/module-pages.test.mjs`
Expected : 5 tests PASS.

- [ ] **Step 5 : brancher la vidéothèque**

Dans `src/lib/videos.ts`, importer `pageModuleKey` et l'utiliser partout où `page.data.module` sert à trouver le module :

```ts
import { pageModuleKey } from './module-pages.mjs';
// toVideo :
	const module = getModule(pageModuleKey(page));
// allVideos, tri :
				moduleRank(pageModuleKey(a)) - moduleRank(pageModuleKey(b)) ||
```

- [ ] **Step 6 : ajouter les scripts de test au site**

Dans `package.json`, ajouter `"test": "node --test \"src/**/*.test.mjs\" \"scripts/**/*.test.mjs\""` et préfixer `check` : `"check": "npm test && astro check && npm run check:leaks && npm run build:interne && npm run check:links"`.

- [ ] **Step 7 : vérifier**

Run : `npm test && npx astro check && npm run build:public && npm run build:interne`
Expected : tests PASS, `0 errors`, deux builds terminés.

- [ ] **Step 8 : commit**

```bash
git add src/lib/module-pages.mjs src/lib/module-pages.test.mjs src/lib/videos.ts package.json
git commit -m "Rattacher une page action à son module par son dossier

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2 : grille « Que voulez-vous faire ? » et habillage des captures

**Files :**
- Create : `src/components/ModuleActions.astro`
- Modify : `src/styles/theme.css` (fin du fichier)

**Interfaces :**
- Consumes : `moduleActionPages` (tâche 1), `pagesById`, `pageUrl` (`src/lib/pages.ts`)
- Produces : `<ModuleActions module="mail" />` — n'affiche rien si le module n'a aucune page action. Le titre `## Que voulez-vous faire ?` est écrit dans le MDX (pour la table des matières) ; il sera ajouté avec la première page action (tâche 10).

- [ ] **Step 1 : écrire le composant**

```astro
---
/** Pages d'action d'un module (dossier modules/<module>/), en cartes. Rien si le module n'en a pas. */
import Icon from './Icon.astro';
import { moduleActionPages } from '../lib/module-pages.mjs';
import { pagesById, pageUrl } from '../lib/pages';

interface Props {
	module: string;
}

const locale = Astro.locals.starlightRoute.locale ?? 'fr';
const actions = moduleActionPages((await pagesById()).values(), locale, Astro.props.module);
---

{
	actions.length > 0 && (
		<ul class="kb-actions not-content">
			{actions.map(({ path, page }) => (
				<li>
					<a class="kb-action-card" href={pageUrl(locale, path)}>
						<span class="kb-action-card__title">{page.data.title}</span>
						{page.data.description && <span class="kb-action-card__desc">{page.data.description}</span>}
						<Icon name="arrow-right" size={18} class="kb-action-card__arrow" />
					</a>
				</li>
			))}
		</ul>
	)
}

<style>
	.kb-actions {
		list-style: none;
		margin: 16px 0 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.kb-action-card {
		position: relative;
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-height: 44px;
		padding: 18px 48px 18px 20px;
		border: 1px solid var(--kb-border);
		border-radius: 14px;
		background: #fff;
		color: var(--kb-ink);
		text-decoration: none;
	}
	.kb-action-card:hover {
		border-color: var(--kb-navy);
	}
	.kb-action-card__title {
		font-family: var(--kb-font-heading);
		font-weight: 600;
		color: var(--kb-navy);
	}
	.kb-action-card__desc {
		font-size: 14px;
		line-height: 1.5;
		color: var(--kb-slate);
	}
	.kb-action-card :global(.kb-action-card__arrow) {
		position: absolute;
		right: 18px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--kb-navy);
	}
	@media (max-width: 50rem) {
		.kb-actions {
			grid-template-columns: 1fr;
		}
	}
</style>
```

L'icône `arrow-right` existe déjà dans `src/components/Icon.astro`.

- [ ] **Step 2 : habiller les captures des étapes**

À la fin de `src/styles/theme.css` :

```css
/* Captures dans les étapes (<Steps>) des pages action. */
.sl-markdown-content .sl-steps img {
	display: block;
	margin-block: 12px 4px;
	border: 1px solid var(--kb-border);
	border-radius: 12px;
	box-shadow: 0 12px 32px -16px rgba(10, 32, 74, 0.35);
}
```

- [ ] **Step 3 : vérifier sur une page d'essai temporaire**

Créer `src/content/docs/fr/modules/mail/essai-grille.mdx` :

```mdx
---
title: Essai de grille
description: Page temporaire.
audience: public
---

import { Steps } from '@astrojs/starlight/components';

<Steps>

1. Première étape.

   ![Capture d’essai](./mail.jpg)

</Steps>
```

Ajouter provisoirement à `src/content/docs/fr/modules/mail/index.mdx`, après le bloc `</Essentiel>` :

```mdx
import ModuleActions from '../../../../../components/ModuleActions.astro';

## Que voulez-vous faire ?

<ModuleActions module="mail" />
```

(l'`import` se place avec les autres, en haut du fichier). Run : `npm run build:public && grep -c "kb-action-card" dist/public/fr/modules/mail/index.html && grep -c "sl-steps" dist/public/fr/modules/mail/essai-grille/index.html`
Expected : `1` puis `1`. Vérifier aussi que la page d'essai n'est pas devenue un module : `grep -o 'class="kb-module-card"' dist/public/fr/modules/index.html | wc -l` donne le même nombre qu'avant l'ajout (le relever avec un build fait juste avant ce step).

- [ ] **Step 4 : retirer la page d'essai et la grille provisoire**

Supprimer `essai-grille.mdx` et remettre `index.mdx` dans son état (`git checkout src/content/docs/fr/modules/mail/index.mdx`).

- [ ] **Step 5 : builds et commit**

Run : `npx astro check && npm run build:public && npm run build:interne` — Expected : `0 errors`, deux builds.

```bash
git add src/components/ModuleActions.astro src/styles/theme.css
git commit -m "Grille des actions d'un module et habillage des captures d'étapes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3 : refuser les images avec métadonnées

**Files :**
- Create : `scripts/check-images.mjs`, `scripts/check-images.test.mjs`
- Modify : `package.json`

**Interfaces :**
- Produces : `metadataProblems(meta: { exif?, xmp?, iptc? }) → string[]` ; commande `npm run check:images`

- [ ] **Step 1 : test qui échoue**

```js
// scripts/check-images.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { metadataProblems, scanImages } from './check-images.mjs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('metadataProblems liste les blocs présents', () => {
	assert.deepEqual(metadataProblems({}), []);
	assert.deepEqual(metadataProblems({ exif: Buffer.from('x'), icc: Buffer.from('y') }), ['EXIF']);
	assert.deepEqual(metadataProblems({ xmp: Buffer.from('x'), iptc: Buffer.from('y') }), ['XMP', 'IPTC']);
});

test('scanImages trouve une image avec EXIF et ignore une image propre', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-images-'));
	const pixel = { create: { width: 4, height: 4, channels: 3, background: '#fff' } };
	await writeFile(join(dir, 'propre.png'), await sharp(pixel).png().toBuffer());
	await writeFile(join(dir, 'exif.jpg'), await sharp(pixel).jpeg().withExif({ IFD0: { Artist: 'test' } }).toBuffer());
	const found = await scanImages([dir]);
	assert.deepEqual(found.map((f) => [f.file.endsWith('exif.jpg'), f.problems]), [[true, ['EXIF']]]);
});
```

- [ ] **Step 2 : vérifier l'échec**

Run : `node --test scripts/check-images.test.mjs` — Expected : FAIL, module introuvable.

- [ ] **Step 3 : implémenter**

```js
// scripts/check-images.mjs
// Les images publiées ne doivent contenir aucune métadonnée (EXIF, XMP, IPTC) : lieu, appareil, logiciel…
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const IMAGE = /\.(png|jpe?g|webp|avif)$/i;
const BLOCKS = [
	['exif', 'EXIF'],
	['xmp', 'XMP'],
	['iptc', 'IPTC'],
];

export function metadataProblems(meta) {
	return BLOCKS.filter(([key]) => meta[key]).map(([, label]) => label);
}

async function* walk(dir) {
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) yield* walk(path);
		else if (IMAGE.test(entry.name)) yield path;
	}
}

export async function scanImages(dirs) {
	const found = [];
	for (const dir of dirs) {
		for await (const file of walk(dir)) {
			const problems = metadataProblems(await sharp(file).metadata());
			if (problems.length) found.push({ file, problems });
		}
	}
	return found;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const dirs = process.argv.slice(2);
	const found = await scanImages(dirs.length ? dirs : ['src/content/docs', 'src/assets']);
	for (const { file, problems } of found) console.error(`  ${file} : ${problems.join(', ')}`);
	if (found.length) {
		console.error(`check:images ÉCHEC — ${found.length} image(s) avec métadonnées. Les réenregistrer sans métadonnées (sharp, ou exiftool -all=).`);
		process.exit(1);
	}
	console.log('check:images OK — aucune métadonnée dans les images publiées.');
}
```

- [ ] **Step 4 : tests et contrôle du dépôt**

Run : `node --test scripts/check-images.test.mjs && node scripts/check-images.mjs`
Expected : 2 tests PASS, puis `check:images OK` (les images actuelles ont été contrôlées sans métadonnées le 2026-11-14). Si une image échoue, la réenregistrer : `node -e "require('sharp')('F').toBuffer().then(b=>require('fs').writeFileSync('F',b))"` en remplaçant `F`.

- [ ] **Step 5 : brancher dans `check`**

`package.json` : `"check:images": "node scripts/check-images.mjs"` et `"check": "npm test && npm run check:images && astro check && …"` (le reste inchangé).

- [ ] **Step 6 : commit**

```bash
git add scripts/check-images.mjs scripts/check-images.test.mjs package.json
git commit -m "Contrôle : aucune métadonnée dans les images publiées

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4 : squelette du studio et scénarios

**Files :**
- Create : `studio/package.json`, `studio/.gitignore`, `studio/lib/config.mjs`, `studio/lib/scenario.mjs`, `studio/test/scenario.test.mjs`
- Modify : `.gitignore` (racine)

**Interfaces :**
- Produces (config) : `SECRETS_DIR`, `PROFILE_DIR`, `VNC_PASSWD_FILE`, `VNC_PASSWORD_FILE`, `GRADIUM_KEY_FILE`, `VOICES_FILE`, `STUDIO_DIR`, `OUT_DIR`, `SITE_DOCS`, `DISPLAY = ':99'`, `SCREEN = { width: 1920, height: 1080 }`, `FPS = 30`, `VNC_PORT = 5901`, `ensureSecretsDir() → Promise<void>`, `outDir(scenarioId, locale) → string`, `captureDir(pageUrl) → string`
- Produces (scenario) : `LANGUES = ['fr', 'en']`, `parseScenario(text: string) → Scenario` (lève `ScenarioError` avec la liste des erreurs), `localiser(value, locale)`, `loadScenario(id) → Promise<Scenario>`

Format d'un scénario (YAML) :

```yaml
id: mail/message-absence
url: https://mail-ng.linagora.com/
titre: { fr: "…", en: "…" }
page: { fr: /fr/modules/mail/message-absence/, en: /en/modules/mail/message-absence/ }
masques:                       # zones floutées pendant captures et film
  - { role: navigation, name: { fr: "…", en: "…" } }
  - { rect: [0, 64, 280, 1016] }
preparation: []                # étapes non filmées, avant le film
etapes:                        # étapes filmées
  - id: parametres             # unique, [a-z0-9-]
    titre: { fr: "…", en: "…" }
    voix: { fr: "…", en: "…" }  # facultatif
    action: cliquer            # cliquer | saisir | touche | attendre | verifier
    cible: { role: button, name: { fr: "…", en: "…" }, exact: true }
    capture: { fichier: 01-parametres.png, marge: 32 }   # facultatif ; zone: [x, y, l, h] facultatif
    duree: 2.5                 # secondes, facultatif (défaut 2)
remise_en_etat: []             # exécutées à la fin, même après un échec
```

Une cible est `{ role, name }`, `{ texte }` ou `{ rect: [x, y, l, h] }`. Un texte est une chaîne (identique dans les deux langues) ou `{ fr, en }`. `saisir` demande `texte`, `touche` demande `touche` (ex. `Enter`), `attendre` demande `secondes` ou `cible`, `verifier` demande `cible` et accepte `coche: true|false`.

- [ ] **Step 1 : créer le projet**

```bash
mkdir -p studio/lib studio/bin studio/test/fixtures studio/scenarios/mail studio/compositions/assets
cd studio && npm init -y >/dev/null
npm install --save-exact yaml@2.9.1 sharp@0.35.5 playwright gsap
cd ..
```

Puis éditer `studio/package.json` :

```json
{
  "name": "twake-academy-studio",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22.23.4" },
  "scripts": {
    "test": "node --test test/*.test.mjs",
    "test:integration": "node --test test/integration/*.test.mjs",
    "login": "node bin/login.mjs",
    "explorer": "node bin/explorer.mjs",
    "tournage": "node bin/tournage.mjs",
    "montage": "node bin/montage.mjs",
    "voix": "node bin/voix.mjs"
  }
}
```

(garder le bloc `dependencies` écrit par npm). `studio/.gitignore` :

```
node_modules/
out/
```

Run : `cd studio && npx playwright install chromium && cd ..` — Expected : le navigateur correspondant à la version épinglée est installé (ou déjà présent).

- [ ] **Step 2 : configuration**

```js
// studio/lib/config.mjs
// Chemins et réglages du studio. Les secrets vivent hors du dépôt, dans SECRETS_DIR (700).
import { mkdir, chmod } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SECRETS_DIR = process.env.STUDIO_SECRETS_DIR ?? join(homedir(), '.config', 'twake-academy-studio');
export const PROFILE_DIR = join(SECRETS_DIR, 'chromium-profile');
export const VNC_PASSWD_FILE = join(SECRETS_DIR, 'vnc.passwd');
export const VNC_PASSWORD_FILE = join(SECRETS_DIR, 'vnc.password');
export const GRADIUM_KEY_FILE = join(SECRETS_DIR, 'gradium-api-key');
export const VOICES_FILE = join(SECRETS_DIR, 'voices.json');

export const STUDIO_DIR = fileURLToPath(new URL('..', import.meta.url));
export const OUT_DIR = join(STUDIO_DIR, 'out');
export const SITE_DOCS = join(STUDIO_DIR, '..', 'src', 'content', 'docs');

export const DISPLAY = process.env.STUDIO_DISPLAY ?? ':99';
export const SCREEN = { width: 1920, height: 1080 };
export const FPS = 30;
export const VNC_PORT = 5901;

export async function ensureSecretsDir() {
	await mkdir(SECRETS_DIR, { recursive: true, mode: 0o700 });
	await chmod(SECRETS_DIR, 0o700);
}

/** Dossier de sortie d'un scénario dans une langue : out/mail/message-absence/fr. */
export const outDir = (scenarioId, locale) => join(OUT_DIR, ...scenarioId.split('/'), locale);

/** Dossier des captures d'une page : /fr/modules/mail/message-absence/ → src/content/docs/fr/modules/mail/message-absence. */
export const captureDir = (pageUrl) => join(SITE_DOCS, ...pageUrl.split('/').filter(Boolean));
```

- [ ] **Step 3 : tests du scénario (échec attendu)**

```js
// studio/test/scenario.test.mjs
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
	assert.ok(erreurs(valide.replace('action: saisir', 'action: glisser')).some((e) => e.includes('etapes[1].action')));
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
```

Run : `cd studio && node --test test/scenario.test.mjs` — Expected : FAIL, module introuvable.

- [ ] **Step 4 : implémenter**

```js
// studio/lib/scenario.mjs
// Scénario d'une action : lecture YAML, validation (toutes les erreurs d'un coup), localisation.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { STUDIO_DIR } from './config.mjs';

export const LANGUES = ['fr', 'en'];
const ACTIONS = ['cliquer', 'saisir', 'touche', 'attendre', 'verifier'];
const ID = /^[a-z0-9-]+$/;
const FICHIER = /^\d{2}-[a-z0-9-]+\.png$/;

export class ScenarioError extends Error {
	constructor(erreurs) {
		super(`Scénario invalide :\n  - ${erreurs.join('\n  - ')}`);
		this.erreurs = erreurs;
	}
}

function texte(value, chemin, erreurs) {
	if (typeof value === 'string' && value.trim()) return;
	if (value && typeof value === 'object') {
		for (const l of LANGUES) if (typeof value[l] !== 'string' || !value[l].trim()) erreurs.push(`${chemin}.${l} : texte manquant`);
		return;
	}
	erreurs.push(`${chemin} : texte manquant`);
}

function rect(value, chemin, erreurs) {
	if (!Array.isArray(value) || value.length !== 4 || !value.every(Number.isFinite)) erreurs.push(`${chemin} : [x, y, largeur, hauteur] attendu`);
}

function cible(value, chemin, erreurs) {
	if (!value || typeof value !== 'object') return erreurs.push(`${chemin} : cible manquante`);
	if ('rect' in value) return rect(value.rect, `${chemin}.rect`, erreurs);
	if ('role' in value) return texte(value.name, `${chemin}.name`, erreurs);
	if ('texte' in value) return texte(value.texte, `${chemin}.texte`, erreurs);
	erreurs.push(`${chemin} : { role, name }, { texte } ou { rect } attendu`);
}

function etape(e, chemin, erreurs, filmee) {
	if (!e || typeof e !== 'object') return erreurs.push(`${chemin} : étape attendue`);
	if (filmee) {
		if (typeof e.id !== 'string' || !ID.test(e.id)) erreurs.push(`${chemin}.id : identifiant [a-z0-9-] attendu`);
		texte(e.titre, `${chemin}.titre`, erreurs);
		if (e.voix !== undefined) texte(e.voix, `${chemin}.voix`, erreurs);
		if (e.duree !== undefined && !(Number.isFinite(e.duree) && e.duree > 0)) erreurs.push(`${chemin}.duree : nombre de secondes positif attendu`);
		if (e.capture !== undefined) {
			if (!FICHIER.test(e.capture?.fichier ?? '')) erreurs.push(`${chemin}.capture.fichier : nom « 01-mot-cle.png » attendu`);
			if (e.capture?.zone !== undefined) rect(e.capture.zone, `${chemin}.capture.zone`, erreurs);
			if (e.capture?.zone === undefined && !e.cible) erreurs.push(`${chemin}.capture : zone ou cible attendue`);
		}
	}
	if (!ACTIONS.includes(e.action)) return erreurs.push(`${chemin}.action : ${ACTIONS.join(', ')} attendu`);
	if (e.action === 'attendre') {
		if (e.cible) cible(e.cible, `${chemin}.cible`, erreurs);
		else if (!(Number.isFinite(e.secondes) && e.secondes > 0)) erreurs.push(`${chemin} : secondes ou cible attendue`);
		return;
	}
	if (e.action === 'touche') {
		if (typeof e.touche !== 'string' || !e.touche) erreurs.push(`${chemin}.touche : touche attendue (ex. Enter)`);
		return;
	}
	cible(e.cible, `${chemin}.cible`, erreurs);
	if (e.action === 'saisir') texte(e.texte, `${chemin}.texte`, erreurs);
	if (e.action === 'verifier' && e.coche !== undefined && typeof e.coche !== 'boolean') erreurs.push(`${chemin}.coche : true ou false attendu`);
}

function liste(value, chemin, erreurs, filmee, obligatoire) {
	if (value === undefined && !obligatoire) return [];
	if (!Array.isArray(value)) {
		erreurs.push(`${chemin} : liste attendue${obligatoire ? ' (obligatoire, même vide)' : ''}`);
		return [];
	}
	value.forEach((e, i) => etape(e, `${chemin}[${i}]`, erreurs, filmee));
	return value;
}

export function parseScenario(source) {
	const s = parse(source) ?? {};
	const erreurs = [];
	if (typeof s.id !== 'string' || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(s.id)) erreurs.push('id : « module/action » attendu');
	if (typeof s.url !== 'string' || !s.url.startsWith('https://')) erreurs.push('url : adresse https attendue');
	texte(s.titre, 'titre', erreurs);
	for (const l of LANGUES) if (typeof s.page?.[l] !== 'string' || !s.page[l].startsWith(`/${l}/`)) erreurs.push(`page.${l} : chemin « /${l}/… » attendu`);
	(s.masques ?? []).forEach((m, i) => cible(m, `masques[${i}]`, erreurs));
	const preparation = liste(s.preparation, 'preparation', erreurs, false, false);
	const etapes = liste(s.etapes, 'etapes', erreurs, true, true);
	if (Array.isArray(s.etapes) && !s.etapes.length) erreurs.push('etapes : au moins une étape');
	const ids = etapes.map((e) => e?.id);
	for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) erreurs.push(`etapes : identifiant « ${id} » en double`);
	const remise = liste(s.remise_en_etat, 'remise_en_etat', erreurs, false, true);
	if (erreurs.length) throw new ScenarioError(erreurs);
	return {
		...s,
		masques: s.masques ?? [],
		preparation,
		etapes: etapes.map((e) => ({ duree: 2, ...e })),
		remise_en_etat: remise,
	};
}

/** Remplace récursivement chaque objet { fr, en } par sa valeur dans `locale`. */
export function localiser(value, locale) {
	if (Array.isArray(value)) return value.map((v) => localiser(v, locale));
	if (value && typeof value === 'object') {
		const keys = Object.keys(value);
		if (keys.length && keys.every((k) => LANGUES.includes(k))) return value[locale];
		return Object.fromEntries(keys.map((k) => [k, localiser(value[k], locale)]));
	}
	return value;
}

export async function loadScenario(id) {
	return parseScenario(await readFile(join(STUDIO_DIR, 'scenarios', `${id}.yml`), 'utf8'));
}
```

Attention : dans `localiser`, `page: { fr, en }` devient une chaîne, ce qui est voulu.

- [ ] **Step 5 : tests**

Run : `cd studio && node --test test/scenario.test.mjs` — Expected : 9 tests PASS.

- [ ] **Step 6 : exclure le studio des outils du site**

Ajouter à `.gitignore` (racine) : `studio/node_modules/` et `studio/out/`. Exclure `studio/` de `astro check` : dans `tsconfig.json`, `"exclude": ["dist", "design/reference", "studio"]`. Run : `npx astro check` — Expected : `0 errors`.

- [ ] **Step 7 : commit**

```bash
git add studio/package.json studio/package-lock.json studio/.gitignore studio/lib/config.mjs studio/lib/scenario.mjs studio/test/scenario.test.mjs .gitignore tsconfig.json
git commit -m "Studio : squelette et validation des scénarios

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5 : HyperFrames — installation et essai du gabarit de montage

But : valider tôt, sur un rendu réel, le motif exact que la tâche 12 générera (vidéo dans un conteneur zoomé par GSAP, titres, audio, polices locales). C'est une tâche d'essai : le projet d'essai est jetable, seuls la version épinglée et les constats sont gardés.

**Files :**
- Modify : `studio/package.json` (dépendance `hyperframes`)
- Create : `studio/README.md` (section « HyperFrames »), `studio/compositions/assets/` (logo, polices)

**Interfaces :**
- Produces : version exacte de `hyperframes` ; constats notés dans `studio/README.md` (fichiers requis à côté d'`index.html`, chargement de GSAP, attributs acceptés sur `<video>` et `<audio>` imbriqués) ; actifs de montage dans `studio/compositions/assets/`.

- [ ] **Step 1 : installer le plugin Claude Code et le CLI**

```bash
claude plugin marketplace add heygen-com/hyperframes
claude plugin install hyperframes@hyperframes
cd studio && npm install --save-exact --save-dev hyperframes && npx hyperframes --version && cd ..
```

Expected : une version affichée. Noter que le plugin s'active dans une nouvelle session Claude Code ; le CLI suffit pour ce plan.

- [ ] **Step 2 : copier les actifs**

```bash
cp src/assets/twake-logo.png studio/compositions/assets/twake-logo.png
cp node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2 studio/compositions/assets/inter-400.woff2
cp node_modules/@fontsource/inter-tight/files/inter-tight-latin-600-normal.woff2 studio/compositions/assets/inter-tight-600.woff2
ls studio/compositions/assets
```

Expected : trois fichiers. Si un nom de police diffère, `ls node_modules/@fontsource/inter*/files | grep latin-[46]00-normal.woff2`.

- [ ] **Step 3 : préparer une vidéo d'essai**

```bash
mkdir -p studio/out/essai-hf/assets
ffmpeg -y -f lavfi -i testsrc2=size=1920x1080:rate=30 -t 6 -pix_fmt yuv420p studio/out/essai-hf/assets/rush.mp4
ffmpeg -y -f lavfi -i "sine=frequency=440:duration=1.5" studio/out/essai-hf/assets/voix-essai.wav
cp studio/compositions/assets/* studio/out/essai-hf/assets/
cp studio/node_modules/gsap/dist/gsap.min.js studio/out/essai-hf/assets/
```

- [ ] **Step 4 : écrire la composition d'essai (le motif de la tâche 12)**

`studio/out/essai-hf/index.html` :

```html
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<style>
	@font-face { font-family: 'Inter Tight'; src: url(assets/inter-tight-600.woff2); font-weight: 600; }
	html, body { margin: 0; background: #0a204a; }
	#root { position: relative; width: 1920px; height: 1080px; overflow: hidden; isolation: isolate; }
	.clip { position: absolute; inset: 0; }
	#zoom { position: absolute; inset: 0; transform-origin: 0 0; }
	#zoom video { width: 1920px; height: 1080px; display: block; }
	.titre { inset: auto 0 64px; text-align: center; font: 600 44px 'Inter Tight'; color: #fff; }
	#intro { display: grid; place-items: center; color: #fff; font: 600 72px 'Inter Tight'; }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="root" data-start="0" data-width="1920" data-height="1080" data-duration="9">
	<section id="intro" class="clip" data-start="0" data-duration="2" data-track-index="0">Essai</section>
	<div id="ecran" class="clip" data-start="2" data-duration="6" data-track-index="1">
		<div id="zoom"><video id="rush" src="assets/rush.mp4" data-start="2" data-duration="6" muted playsinline></video></div>
	</div>
	<div id="titre-1" class="clip titre" data-start="2.5" data-duration="3" data-track-index="2">1. Première étape</div>
	<audio id="voix-1" src="assets/voix-essai.wav" data-start="2.7" data-duration="1.5" data-track-index="3"></audio>
	<section id="fin" class="clip" data-start="8" data-duration="1" data-track-index="0" style="display:grid;place-items:center;color:#fff;font:600 48px 'Inter Tight'">Fin</section>
</div>
<script>
	const tl = gsap.timeline({ paused: true });
	tl.to('#zoom', { x: -480, y: -270, scale: 1.5, duration: 0.8, ease: 'power2.inOut' }, 2.6);
	tl.to('#zoom', { x: 0, y: 0, scale: 1, duration: 0.8, ease: 'power2.inOut' }, 6.4);
	tl.from('#titre-1', { opacity: 0, y: 24, duration: 0.4 }, 2.5);
	window.__timelines = window.__timelines || {};
	window.__timelines['root'] = tl;
</script>
</body>
</html>
```

- [ ] **Step 5 : lint, check, rendu**

```bash
cd studio/out/essai-hf && npx --prefix ../.. hyperframes lint && npx --prefix ../.. hyperframes check && npx --prefix ../.. hyperframes render --quality draft --output essai.mp4; cd -
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of compact studio/out/essai-hf/essai.mp4
```

Expected : rendu terminé ; durée ≈ 9 s ; un flux vidéo 1920×1080 et un flux audio. Si `lint` exige d'autres fichiers (manifeste, `package.json` de projet…), lancer `npx hyperframes init studio/out/essai-init`, comparer, copier le minimum requis dans `studio/compositions/scaffold/` et le noter.

- [ ] **Step 6 : contrôler le rendu à l'œil**

```bash
for t in 1 3 4 7 8.5; do ffmpeg -y -v error -ss $t -i studio/out/essai-hf/essai.mp4 -frames:v 1 studio/out/essai-hf/t$t.png; done
```

Ouvrir les cinq images (outil Read). Expected : t1 « Essai » sur fond navy ; t3 mire zoomée ×1,5 avec le titre « 1. Première étape » ; t4 idem ; t7 mire non zoomée ; t8.5 « Fin ». Si la vidéo ne suit pas le zoom ou n'apparaît pas imbriquée dans `#zoom`, essayer `<video>` directement sous `#ecran` et zoomer `#ecran` ; noter la variante qui marche.

- [ ] **Step 7 : noter les constats**

Créer `studio/README.md` :

```markdown
# Studio Twake Academy

Chaîne de production des captures et vidéos des pages action (voir docs/superpowers/specs/2026-11-14-guides-actions-mail-design.md). Hors des builds du site.

## HyperFrames

- Version épinglée : <version affichée au step 1>.
- Composition : `index.html` à la racine du projet, `#root` avec `data-composition-id="root"`, éléments datés en `class="clip"`, chronologie GSAP enregistrée dans `window.__timelines['root']`.
- GSAP et polices sont copiés localement dans `assets/` (aucun CDN).
- <constats du step 5 et 6 : fichiers requis en plus d'index.html, variante de zoom retenue>
```

(remplacer les deux lignes entre chevrons par les constats réels avant le commit).

- [ ] **Step 8 : commit**

```bash
git add studio/package.json studio/package-lock.json studio/README.md studio/compositions/
git commit -m "Studio : HyperFrames épinglé et gabarit de montage validé par un rendu d'essai

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6 : écran virtuel, navigateur, connexion de Michel

**Files :**
- Create : `studio/lib/display.mjs`, `studio/lib/browser.mjs`, `studio/bin/login.mjs`, `studio/test/integration/browser.test.mjs`, `studio/test/fixtures/sso.html`

**Interfaces :**
- Consumes : config (tâche 4)
- Produces : `startXvfb({ display?, screen? }) → Promise<ChildProcess>` ; `startVnc({ display?, port?, passwdFile? }) → Promise<ChildProcess>` ; `stopProcess(proc) → Promise<void>` ; `openBrowser({ url, mode: 'login'|'tournage', locale?, display?, profileDir?, initScript? }) → Promise<{ context, page }>` ; `class SessionExpiree extends Error` ; `ensureSession(page, url, { timeout? }) → Promise<void>`

- [ ] **Step 1 : installer x11vnc**

Run : `sudo apt-get install -y x11vnc && which x11vnc` — Expected : `/usr/bin/x11vnc`. (Xvfb, xdotool, ffmpeg sont déjà installés.)

- [ ] **Step 2 : test d'intégration qui échoue**

`studio/test/fixtures/sso.html` :

```html
<!doctype html><meta charset="utf-8"><title>SSO</title><p>Connexion</p>
```

```js
// studio/test/integration/browser.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { startXvfb, stopProcess } from '../../lib/display.mjs';
import { ensureSession, openBrowser, SessionExpiree } from '../../lib/browser.mjs';

const fixture = (name) => pathToFileURL(join(import.meta.dirname, '..', 'fixtures', name)).href;

test('navigateur en mode tournage sur l’écran virtuel, plein écran 1920×1080', async () => {
	const xvfb = await startXvfb({ display: ':98' });
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	const { context, page } = await openBrowser({ url: fixture('sso.html'), mode: 'tournage', display: ':98', profileDir });
	try {
		const size = await page.evaluate(() => [window.innerWidth, window.innerHeight]);
		assert.deepEqual(size, [1920, 1080]);
	} finally {
		await context.close();
		await stopProcess(xvfb);
	}
});

test('ensureSession lève SessionExpiree quand la page a quitté l’hôte attendu', async () => {
	const xvfb = await startXvfb({ display: ':98' });
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	const { context, page } = await openBrowser({ url: fixture('sso.html'), mode: 'tournage', display: ':98', profileDir });
	try {
		await assert.rejects(ensureSession(page, 'https://mail-ng.linagora.com/', { timeout: 2000 }), SessionExpiree);
	} finally {
		await context.close();
		await stopProcess(xvfb);
	}
});
```

Run : `cd studio && node --test test/integration/browser.test.mjs` — Expected : FAIL, modules introuvables.

- [ ] **Step 3 : écran virtuel et VNC**

```js
// studio/lib/display.mjs
// Écran virtuel (Xvfb) et accès VNC local, pour que Michel se connecte au SSO dans le navigateur du studio.
import { spawn, execFile } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { DISPLAY, SCREEN, VNC_PASSWD_FILE, VNC_PORT } from './config.mjs';

const run = promisify(execFile);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(check, what, tries = 50) {
	for (let i = 0; i < tries; i++) {
		if (await check().catch(() => false)) return;
		await sleep(100);
	}
	throw new Error(`${what} ne répond pas`);
}

export async function startXvfb({ display = DISPLAY, screen = SCREEN } = {}) {
	if (existsSync(`/tmp/.X${display.slice(1)}-lock`)) throw new Error(`L'écran ${display} est déjà utilisé (/tmp/.X${display.slice(1)}-lock).`);
	const proc = spawn('Xvfb', [display, '-screen', '0', `${screen.width}x${screen.height}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' });
	await waitFor(async () => (await run('xdotool', ['getdisplaygeometry'], { env: { ...process.env, DISPLAY: display } })).stdout.trim() === `${screen.width} ${screen.height}`, `Xvfb ${display}`);
	return proc;
}

export async function startVnc({ display = DISPLAY, port = VNC_PORT, passwdFile = VNC_PASSWD_FILE } = {}) {
	const proc = spawn('x11vnc', ['-display', display, '-localhost', '-rfbport', String(port), '-rfbauth', passwdFile, '-forever', '-shared', '-noxdamage', '-quiet'], { stdio: 'ignore' });
	await waitFor(async () => (await run('bash', ['-c', `exec 3<>/dev/tcp/127.0.0.1/${port}`])) !== undefined, `x11vnc :${port}`);
	return proc;
}

export async function stopProcess(proc) {
	if (!proc || proc.exitCode !== null) return;
	proc.kill('SIGTERM');
	await once(proc, 'exit');
}
```

- [ ] **Step 4 : navigateur**

```js
// studio/lib/browser.mjs
// Chromium à profil persistant (la session SSO de Michel y reste) affiché sur l'écran virtuel.
import { chromium } from 'playwright';
import { DISPLAY, PROFILE_DIR, SCREEN } from './config.mjs';

export class SessionExpiree extends Error {
	constructor(url) {
		super(`Session expirée : la page a été redirigée vers ${url}. Relancez « npm run login » et reconnectez-vous.`);
	}
}

export async function openBrowser({ url, mode, locale = 'fr', display = DISPLAY, profileDir = PROFILE_DIR, initScript }) {
	const args = ['--window-position=0,0', `--window-size=${SCREEN.width},${SCREEN.height}`, `--lang=${locale === 'en' ? 'en-US' : 'fr-FR'}`, '--no-first-run', '--disable-session-crashed-bubble'];
	if (mode === 'tournage') args.push('--kiosk');
	const context = await chromium.launchPersistentContext(profileDir, {
		headless: false,
		viewport: null,
		locale: locale === 'en' ? 'en-US' : 'fr-FR',
		args,
		ignoreDefaultArgs: ['--enable-automation'],
		env: { ...process.env, DISPLAY: display },
	});
	if (initScript) await context.addInitScript(initScript);
	const page = context.pages()[0] ?? (await context.newPage());
	await page.goto(url, { waitUntil: 'domcontentloaded' });
	return { context, page };
}

/** Vérifie que l'application est restée sur son hôte (sinon : redirection vers le SSO). */
export async function ensureSession(page, url, { timeout = 15000 } = {}) {
	await page.waitForLoadState('networkidle', { timeout }).catch(() => {});
	if (new URL(page.url()).host !== new URL(url).host) throw new SessionExpiree(page.url());
}
```

- [ ] **Step 5 : tests d'intégration**

Run : `cd studio && node --test test/integration/browser.test.mjs` — Expected : 2 PASS. Si `innerWidth` vaut 1920 mais `innerHeight` moins de 1080, le mode kiosque n'est pas actif : ajouter `--start-fullscreen` et relancer.

- [ ] **Step 6 : commande de connexion**

```js
// studio/bin/login.mjs
// Ouvre le navigateur du studio sur l'écran virtuel, accessible en VNC par tunnel SSH, pour se connecter au SSO.
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { promisify } from 'node:util';
import { ensureSecretsDir, VNC_PASSWD_FILE, VNC_PASSWORD_FILE, VNC_PORT } from '../lib/config.mjs';
import { startVnc, startXvfb, stopProcess } from '../lib/display.mjs';
import { openBrowser } from '../lib/browser.mjs';

const url = process.argv[2] ?? 'https://mail-ng.linagora.com/';
await ensureSecretsDir();
if (!existsSync(VNC_PASSWD_FILE)) {
	const password = randomBytes(6).toString('base64url').slice(0, 8); // VNC : 8 caractères au plus
	await writeFile(VNC_PASSWORD_FILE, `${password}\n`, { mode: 0o600 });
	await promisify(execFile)('x11vnc', ['-storepasswd', password, VNC_PASSWD_FILE]);
}

const xvfb = await startXvfb();
const vnc = await startVnc();
const { context } = await openBrowser({ url, mode: 'login' });
console.log(`
Navigateur prêt sur ${url}.
1. Sur votre Mac : ssh -N -L ${VNC_PORT}:localhost:${VNC_PORT} ${process.env.USER}@${hostname()}
2. Ouvrez vnc://localhost:${VNC_PORT} (Partage d'écran). Mot de passe : cat ${VNC_PASSWORD_FILE} dans votre propre session SSH.
3. Connectez-vous au SSO (cochez « rester connecté » si proposé), puis ouvrez Mail, Calendar, Chat… une fois chacun.
Appuyez sur Entrée ici (ou Ctrl+C) quand c'est fait.`);

const fermer = async () => {
	await context.close().catch(() => {});
	await stopProcess(vnc);
	await stopProcess(xvfb);
	process.exit(0);
};
process.once('SIGINT', fermer);
process.once('SIGTERM', fermer);
await createInterface({ input: process.stdin }).question('');
await fermer();
```

Le mot de passe VNC n'est jamais affiché par la commande : Michel le lit dans sa propre session SSH.

- [ ] **Step 7 : connexion réelle de Michel (avec lui)**

Lancer `cd studio && npm run login` en arrière-plan. Transmettre à Michel les étapes 1 à 3 affichées. Quand il confirme, envoyer `SIGTERM` au processus. Vérifier ensuite sans VNC :

```bash
cd studio && node -e "
import('./lib/display.mjs').then(async ({ startXvfb, stopProcess }) => {
  const { openBrowser, ensureSession } = await import('./lib/browser.mjs');
  const x = await startXvfb(); const { context, page } = await openBrowser({ url: 'https://mail-ng.linagora.com/', mode: 'tournage' });
  try { await ensureSession(page, 'https://mail-ng.linagora.com/'); console.log('SESSION OK', await page.title()); }
  finally { await context.close(); await stopProcess(x); }
});"
```

Expected : `SESSION OK Twake Mail`. Vérifier les droits : `stat -c '%a %n' ~/.config/twake-academy-studio ~/.config/twake-academy-studio/*` → `700` pour le dossier et le profil, `600` pour les fichiers.

- [ ] **Step 8 : commit**

```bash
git add studio/lib/display.mjs studio/lib/browser.mjs studio/bin/login.mjs studio/test/integration/browser.test.mjs studio/test/fixtures/sso.html
git commit -m "Studio : écran virtuel, navigateur persistant et connexion par VNC

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7 : géométrie, calque et moteur de scénario

**Files :**
- Create : `studio/lib/geometry.mjs`, `studio/lib/overlay.mjs`, `studio/lib/runner.mjs`, `studio/test/geometry.test.mjs`, `studio/test/integration/runner.test.mjs`, `studio/test/fixtures/app.html`, `studio/test/fixtures/scenario.yml`

**Interfaces :**
- Consumes : `parseScenario`, `localiser` (tâche 4) ; `startXvfb`, `openBrowser` (tâche 6)
- Produces :
  - `easeInOutCubic(t) → number` ; `cursorPath(from, to, n) → {x,y}[]` ; `moveDuration(from, to) → ms` ; `rectToBox([x,y,w,h]) → {x,y,width,height}` ; `centre(box) → {x,y}` ; `captureClip(box, { marge, ecran, min }) → {x,y,width,height}` ; `zoomFor(box, ecran) → { x, y, scale }`
  - `OVERLAY_SCRIPT: string` (expose `window.__kb.setMasks(boxes)`, `window.__kb.highlight(box|null)`)
  - `runScenario({ page, scenario, locale, mode: 'repetition'|'captures'|'film', recorder?, durees?, captureDir?, signal?, timeout?, log? }) → Promise<Reperes>` avec `Reperes = { scenario, locale, ecran, etapes: [{ id, numero, titre, voix?, debut, fin, cible? }] }` (secondes depuis le début du film) ; lève `RemiseEnEtatError` (avec `cause`) si la remise en état échoue.

- [ ] **Step 1 : tests de géométrie (échec attendu)**

```js
// studio/test/geometry.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureClip, cursorPath, easeInOutCubic, moveDuration, zoomFor } from '../lib/geometry.mjs';

const ecran = { width: 1920, height: 1080 };

test('easeInOutCubic part de 0, passe par 0,5 et arrive à 1', () => {
	assert.equal(easeInOutCubic(0), 0);
	assert.equal(easeInOutCubic(0.5), 0.5);
	assert.equal(easeInOutCubic(1), 1);
});

test('cursorPath finit exactement sur la cible', () => {
	const path = cursorPath({ x: 0, y: 0 }, { x: 100, y: 50 }, 10);
	assert.equal(path.length, 10);
	assert.deepEqual(path.at(-1), { x: 100, y: 50 });
	assert.ok(path[0].x < 10);
});

test('moveDuration est bornée entre 350 et 1200 ms', () => {
	assert.equal(moveDuration({ x: 0, y: 0 }, { x: 1, y: 0 }), 350);
	assert.equal(moveDuration({ x: 0, y: 0 }, { x: 5000, y: 0 }), 1200);
});

test('captureClip agrandit au minimum, centre sur la cible et reste dans l’écran', () => {
	const clip = captureClip({ x: 1880, y: 10, width: 30, height: 20 }, { marge: 24, ecran, min: { width: 640, height: 360 } });
	assert.deepEqual(clip, { x: 1280, y: 0, width: 640, height: 360 });
});

test('captureClip garde une grande zone telle quelle avec sa marge', () => {
	const clip = captureClip({ x: 400, y: 300, width: 800, height: 400 }, { marge: 20, ecran, min: { width: 640, height: 360 } });
	assert.deepEqual(clip, { x: 380, y: 280, width: 840, height: 440 });
});

test('zoomFor : petit élément au centre → zoom maximal 1,6 centré', () => {
	const z = zoomFor({ x: 940, y: 520, width: 40, height: 40 }, ecran);
	assert.equal(z.scale, 1.6);
	assert.deepEqual([z.x, z.y], [-576, -324]);
});

test('zoomFor ne montre jamais le bord : élément dans un coin → translation bornée', () => {
	const z = zoomFor({ x: 0, y: 0, width: 40, height: 40 }, ecran);
	assert.deepEqual([z.x, z.y], [0, 0]);
});

test('zoomFor : grand élément → pas de zoom', () => {
	assert.equal(zoomFor({ x: 0, y: 0, width: 1500, height: 900 }, ecran).scale, 1);
});
```

Run : `cd studio && node --test test/geometry.test.mjs` — Expected : FAIL.

- [ ] **Step 2 : implémenter la géométrie**

```js
// studio/lib/geometry.mjs
// Calculs purs : trajet du curseur, recadrage des captures, cadrage des zooms du montage.
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function cursorPath(from, to, n) {
	return Array.from({ length: n }, (_, i) => {
		const k = easeInOutCubic((i + 1) / n);
		return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
	});
}

export const moveDuration = (from, to) => clamp(Math.hypot(to.x - from.x, to.y - from.y) * 0.6, 350, 1200);

export const rectToBox = ([x, y, width, height]) => ({ x, y, width, height });
export const centre = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

export function captureClip(box, { marge = 24, ecran, min = { width: 640, height: 360 } }) {
	const width = Math.min(ecran.width, Math.max(box.width + 2 * marge, min.width));
	const height = Math.min(ecran.height, Math.max(box.height + 2 * marge, min.height));
	const c = centre(box);
	return {
		x: Math.round(clamp(c.x - width / 2, 0, ecran.width - width)),
		y: Math.round(clamp(c.y - height / 2, 0, ecran.height - height)),
		width: Math.round(width),
		height: Math.round(height),
	};
}

/** Zoom du montage (transform-origin 0 0) : la cible occupe au plus 60 % de l'écran, ×1,6 au maximum, sans bord visible. */
export function zoomFor(box, ecran) {
	const scale = clamp(Math.min((0.6 * ecran.width) / box.width, (0.6 * ecran.height) / box.height), 1, 1.6);
	const c = centre(box);
	return {
		scale,
		x: Math.round(clamp(ecran.width / 2 - scale * c.x, ecran.width * (1 - scale), 0)),
		y: Math.round(clamp(ecran.height / 2 - scale * c.y, ecran.height * (1 - scale), 0)),
	};
}
```

Run : `cd studio && node --test test/geometry.test.mjs` — Expected : 8 PASS.

- [ ] **Step 3 : calque injecté**

```js
// studio/lib/overlay.mjs
// Script injecté dans chaque page : curseur dessiné (les déplacements Playwright sont instantanés),
// onde au clic, zones floutées (données réelles) et encadré rouge des captures.
export const OVERLAY_SCRIPT = `(() => {
	if (window.__kb) return;
	const css = \`
		#kb-layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647; }
		#kb-layer .kb-mask { position: absolute; border-radius: 8px; backdrop-filter: blur(14px); background: rgba(255,255,255,.35); }
		#kb-layer .kb-highlight { position: absolute; border: 3px solid #e2001a; border-radius: 10px; box-shadow: 0 0 0 4px rgba(226,0,26,.18); }
		#kb-cursor { position: absolute; width: 28px; height: 28px; margin: -2px 0 0 -4px; transition: none; }
		#kb-layer .kb-ripple { position: absolute; width: 44px; height: 44px; margin: -22px; border-radius: 50%; border: 3px solid #e2001a; animation: kb-ripple .5s ease-out forwards; }
		@keyframes kb-ripple { from { transform: scale(.3); opacity: .9 } to { transform: scale(1.2); opacity: 0 } }\`;
	const ready = () => {
		const style = document.createElement('style'); style.textContent = css; document.documentElement.append(style);
		const layer = document.createElement('div'); layer.id = 'kb-layer'; document.documentElement.append(layer);
		const masks = document.createElement('div'); const marks = document.createElement('div'); layer.append(masks, marks);
		const cursor = document.createElement('div'); cursor.id = 'kb-cursor';
		cursor.innerHTML = '<svg viewBox="0 0 28 28" width="28" height="28"><path d="M4 2l18 12-8 1.5L18 25l-4 1.8-4-9.4L4 22z" fill="#0a204a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
		cursor.style.left = innerWidth / 2 + 'px'; cursor.style.top = innerHeight / 2 + 'px';
		layer.append(cursor);
		addEventListener('pointermove', (e) => { cursor.style.left = e.clientX + 'px'; cursor.style.top = e.clientY + 'px'; }, true);
		addEventListener('pointerdown', (e) => {
			const r = document.createElement('div'); r.className = 'kb-ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
			layer.append(r); setTimeout(() => r.remove(), 600);
		}, true);
		const place = (el, b) => Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.width + 'px', height: b.height + 'px' });
		window.__kb = {
			setMasks(boxes) { masks.replaceChildren(...boxes.map((b) => { const m = document.createElement('div'); m.className = 'kb-mask'; place(m, b); return m; })); },
			highlight(box) { marks.replaceChildren(); if (box) { const h = document.createElement('div'); h.className = 'kb-highlight'; place(h, { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12 }); marks.append(h); } },
			cursor(visible) { cursor.style.display = visible ? '' : 'none'; },
		};
	};
	if (document.documentElement) ready(); else document.addEventListener('DOMContentLoaded', ready, { once: true });
})();`;
```

- [ ] **Step 4 : page et scénario de test**

`studio/test/fixtures/app.html` :

```html
<!doctype html>
<html lang="fr"><meta charset="utf-8"><title>Fixture</title>
<style>body{margin:0;font:16px sans-serif} nav{position:fixed;left:0;top:0;width:220px;height:100vh;background:#eef} main{margin-left:240px;padding:24px}</style>
<nav aria-label="Dossiers"><p>Boîte de réception (42)</p></nav>
<main>
	<button onclick="document.getElementById('panneau').hidden=false">Paramètres</button>
	<button>Doublon</button><button>Doublon</button>
	<section id="panneau" hidden aria-label="Absence">
		<label><input type="checkbox" role="switch" id="actif"> Activer</label>
		<label>Message <input id="message" type="text"></label>
		<button onclick="document.body.dataset.enregistre=String(document.getElementById('actif').checked)">Enregistrer</button>
		<button onclick="document.getElementById('actif').checked=false;document.body.dataset.remise='oui'">Désactiver</button>
	</section>
</main></html>
```

`studio/test/fixtures/scenario.yml` :

```yaml
id: essai/absence
url: https://exemple.test/
titre: { fr: Essai, en: Test }
page: { fr: /fr/essai/, en: /en/essai/ }
masques:
  - { role: navigation, name: Dossiers }
  - { role: region, name: Inexistant }
etapes:
  - id: ouvrir
    titre: { fr: Ouvrez les paramètres, en: Open the settings }
    action: cliquer
    cible: { role: button, name: Paramètres }
    capture: { fichier: 01-ouvrir.png }
    duree: 0.2
  - id: activer
    titre: Activer
    action: cliquer
    cible: { role: switch, name: Activer }
    duree: 0.2
  - id: message
    titre: Message
    action: saisir
    cible: { role: textbox, name: Message }
    texte: { fr: Absent, en: Away }
    duree: 0.2
  - id: enregistrer
    titre: Enregistrer
    action: cliquer
    cible: { role: button, name: Enregistrer }
    capture: { fichier: 02-enregistrer.png, marge: 40 }
    duree: 0.2
remise_en_etat:
  - { action: cliquer, cible: { role: button, name: Désactiver } }
  - { action: verifier, cible: { role: switch, name: Activer }, coche: false }
```

- [ ] **Step 5 : tests d'intégration du moteur (échec attendu)**

```js
// studio/test/integration/runner.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { startXvfb, stopProcess } from '../../lib/display.mjs';
import { openBrowser } from '../../lib/browser.mjs';
import { OVERLAY_SCRIPT } from '../../lib/overlay.mjs';
import { parseScenario } from '../../lib/scenario.mjs';
import { RemiseEnEtatError, runScenario } from '../../lib/runner.mjs';

const fixtures = join(import.meta.dirname, '..', 'fixtures');
const url = pathToFileURL(join(fixtures, 'app.html')).href;
let xvfb;
before(async () => (xvfb = await startXvfb({ display: ':98' })));
after(async () => stopProcess(xvfb));

async function ouvrir() {
	const profileDir = await mkdtemp(join(tmpdir(), 'kb-profile-'));
	return openBrowser({ url, mode: 'tournage', display: ':98', profileDir, initScript: OVERLAY_SCRIPT });
}
const scenario = async () => parseScenario(await readFile(join(fixtures, 'scenario.yml'), 'utf8'));
const silence = () => {};

test('captures : fichiers PNG recadrés, masques appliqués, remise en état faite', async () => {
	const { context, page } = await ouvrir();
	const captureDir = await mkdtemp(join(tmpdir(), 'kb-captures-'));
	try {
		const reperes = await runScenario({ page, scenario: await scenario(), locale: 'fr', mode: 'captures', captureDir, timeout: 2000, log: silence });
		assert.deepEqual(reperes.etapes.map((e) => e.id), ['ouvrir', 'activer', 'message', 'enregistrer']);
		const meta = await sharp(join(captureDir, '01-ouvrir.png')).metadata();
		assert.ok(meta.width >= 640 && meta.height >= 360);
		await sharp(join(captureDir, '02-enregistrer.png')).metadata();
		assert.equal(await page.evaluate(() => document.body.dataset.enregistre), 'true');
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui');
		assert.equal(await page.locator('#kb-layer .kb-mask').count(), 1); // « Inexistant » ignoré sans erreur
		assert.equal(await page.locator('#kb-layer .kb-highlight').count(), 0); // encadré retiré après capture
	} finally {
		await context.close();
	}
});

test('une cible introuvable fait échouer le scénario, mais la remise en état s’exécute', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes[2].cible.name = 'Champ absent';
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), /Champ absent/);
		assert.equal(await page.evaluate(() => document.body.dataset.remise), 'oui');
	} finally {
		await context.close();
	}
});

test('une cible ambiguë est refusée', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.etapes[3].cible.name = 'Doublon'; // après l'ouverture du panneau : la remise en état reste possible
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), /ambiguë/);
	} finally {
		await context.close();
	}
});

test('échec de la remise en état : RemiseEnEtatError', async () => {
	const { context, page } = await ouvrir();
	const s = await scenario();
	s.remise_en_etat = [{ action: 'verifier', cible: { role: 'switch', name: 'Activer' }, coche: false }]; // l'interrupteur est resté activé
	try {
		await assert.rejects(runScenario({ page, scenario: s, locale: 'fr', mode: 'repetition', timeout: 1000, log: silence }), RemiseEnEtatError);
	} finally {
		await context.close();
	}
});

test('abandon (signal) : arrêt avant la première étape, remise en état tentée', async () => {
	const { context, page } = await ouvrir();
	const controller = new AbortController();
	controller.abort();
	try {
		// Le panneau n'a jamais été ouvert : « Désactiver » est invisible, la remise en état échoue
		// et l'erreur porte l'abandon comme cause.
		await assert.rejects(
			runScenario({ page, scenario: await scenario(), locale: 'fr', mode: 'repetition', signal: controller.signal, timeout: 1000, log: silence }),
			(e) => e instanceof RemiseEnEtatError && /abort/i.test(String(e.cause?.message))
		);
	} finally {
		await context.close();
	}
});

test('film : les repères respectent la durée minimale et les durées de voix', async () => {
	const { context, page } = await ouvrir();
	const recorder = { actif: false, async start() { this.actif = true; return performance.now(); }, async stop() { this.actif = false; } };
	try {
		const reperes = await runScenario({ page, scenario: await scenario(), locale: 'en', mode: 'film', recorder, durees: { message: 1.0 }, timeout: 2000, log: silence });
		const message = reperes.etapes.find((e) => e.id === 'message');
		assert.ok(message.fin - message.debut >= 1.6 - 0.05, `durée ${message.fin - message.debut}`);
		assert.equal(reperes.etapes[0].titre, 'Open the settings');
		assert.ok(reperes.etapes[0].cible.width > 0);
		assert.equal(recorder.actif, false);
	} finally {
		await context.close();
	}
});
```

Run : `cd studio && node --test test/integration/runner.test.mjs` — Expected : FAIL, `runner.mjs` introuvable.

- [ ] **Step 6 : implémenter le moteur**

```js
// studio/lib/runner.mjs
// Joue un scénario dans la page : répétition (sans sortie), captures (PNG recadrés) ou film (repères pour le montage).
// La remise en état s'exécute toujours, même après un échec ou un abandon.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { SCREEN } from './config.mjs';
import { captureClip, centre, cursorPath, moveDuration, rectToBox } from './geometry.mjs';
import { localiser } from './scenario.mjs';

export class RemiseEnEtatError extends Error {
	constructor(cause, premiere) {
		super(`REMISE EN ÉTAT ÉCHOUÉE : vérifiez le compte à la main. ${cause.message}`, { cause: premiere ?? cause });
		this.remise = cause;
	}
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secondes = () => performance.now() / 1000;

async function trouver(page, cible, timeout) {
	if (cible.rect) return { box: rectToBox(cible.rect) };
	const exact = cible.exact ?? true;
	const loc = cible.role ? page.getByRole(cible.role, { name: cible.name, exact }) : page.getByText(cible.texte, { exact });
	const nom = cible.role ? `${cible.role} « ${cible.name} »` : `texte « ${cible.texte} »`;
	try {
		await loc.first().waitFor({ state: 'visible', timeout });
	} catch {
		throw new Error(`Cible introuvable : ${nom}`);
	}
	const visibles = [];
	for (const l of await loc.all()) if (await l.isVisible()) visibles.push(l);
	if (visibles.length > 1) throw new Error(`Cible ambiguë : ${visibles.length} éléments ${nom}`);
	return { locator: visibles[0], box: await visibles[0].boundingBox() };
}

async function masquer(page, masques, timeout) {
	const boxes = [];
	for (const m of masques) {
		if (m.rect) boxes.push(rectToBox(m.rect));
		else {
			const loc = m.role ? page.getByRole(m.role, { name: m.name, exact: m.exact ?? true }) : page.getByText(m.texte, { exact: m.exact ?? true });
			for (const l of await loc.all()) if (await l.isVisible()) boxes.push(await l.boundingBox());
		}
	}
	await page.evaluate((b) => window.__kb?.setMasks(b), boxes.filter(Boolean));
}

async function deplacer(page, from, to, fluide) {
	if (!fluide) {
		await page.mouse.move(to.x, to.y);
		return to;
	}
	const duree = moveDuration(from, to);
	const n = Math.max(2, Math.round(duree / 16));
	for (const p of cursorPath(from, to, n)) {
		await page.mouse.move(p.x, p.y);
		await sleep(duree / n);
	}
	return to;
}

async function executer(page, e, { timeout, fluide, position }) {
	const trouve = e.cible ? await trouver(page, e.cible, timeout) : undefined;
	let pos = position;
	switch (e.action) {
		case 'cliquer':
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			await page.mouse.click(pos.x, pos.y);
			break;
		case 'saisir':
			pos = await deplacer(page, pos, centre(trouve.box), fluide);
			await page.mouse.click(pos.x, pos.y);
			await page.keyboard.press('ControlOrMeta+A');
			await page.keyboard.type(e.texte, { delay: fluide ? 45 : 0 });
			break;
		case 'touche':
			await page.keyboard.press(e.touche);
			break;
		case 'attendre':
			if (!trouve) await sleep(e.secondes * 1000);
			break;
		case 'verifier':
			if (!trouve.locator) throw new Error('verifier demande une cible par rôle ou par texte, pas un rectangle');
			if (e.coche !== undefined && (await trouve.locator.isChecked()) !== e.coche)
				throw new Error(`Vérification échouée : ${e.cible.name ?? e.cible.texte} devrait être ${e.coche ? 'activé' : 'désactivé'}`);
			break;
	}
	return { box: trouve?.box, position: pos };
}

export async function runScenario({ page, scenario, locale, mode, recorder, durees = {}, captureDir, signal, timeout = 10000, log = console.log }) {
	const s = localiser(scenario, locale);
	const fluide = mode === 'film';
	const reperes = { scenario: s.id, locale, ecran: SCREEN, etapes: [] };
	let position = { x: SCREEN.width / 2, y: SCREEN.height / 2 };
	let premiere;
	try {
		for (const e of s.preparation) {
			signal?.throwIfAborted();
			({ position } = await executer(page, e, { timeout, fluide: false, position }));
		}
		await masquer(page, s.masques, timeout);
		if (mode === 'captures') await mkdir(captureDir, { recursive: true });
		const t0 = mode === 'film' ? (await recorder.start()) / 1000 : secondes();
		for (const [i, e] of s.etapes.entries()) {
			signal?.throwIfAborted();
			const debut = secondes() - t0;
			log(`  ${i + 1}. ${e.titre}`);
			if (mode === 'captures' && e.capture) {
				const cibleBox = e.cible ? (await trouver(page, e.cible, timeout)).box : null;
				await page.evaluate((b) => { window.__kb?.highlight(b); window.__kb?.cursor(false); }, cibleBox);
				await sleep(300);
				const clip = e.capture.zone ? rectToBox(e.capture.zone) : captureClip(cibleBox, { marge: e.capture.marge ?? 24, ecran: SCREEN });
				const png = await page.screenshot({ clip });
				await sharp(png).png({ compressionLevel: 9 }).toFile(join(captureDir, e.capture.fichier));
				await page.evaluate(() => { window.__kb?.highlight(null); window.__kb?.cursor(true); });
			}
			const r = await executer(page, e, { timeout, fluide, position });
			position = r.position;
			await masquer(page, s.masques, timeout);
			if (mode === 'film') {
				const minimum = Math.max(e.duree, (durees[e.id] ?? 0) + 0.6);
				const reste = minimum - (secondes() - t0 - debut);
				if (reste > 0) await sleep(reste * 1000);
			} else await sleep(mode === 'captures' ? 400 : 150);
			reperes.etapes.push({ id: e.id, numero: i + 1, titre: e.titre, voix: e.voix, debut, fin: secondes() - t0, cible: r.box });
		}
	} catch (error) {
		premiere = error;
	} finally {
		if (recorder?.actif) await recorder.stop().catch((error) => log(`Arrêt de l'enregistrement : ${error.message}`));
	}
	try {
		for (const e of s.remise_en_etat) ({ position } = await executer(page, e, { timeout, fluide: false, position }));
	} catch (error) {
		throw new RemiseEnEtatError(error, premiere);
	}
	if (premiere) throw premiere;
	return reperes;
}
```

Note : `recorder.start()` renvoie un instant en millisecondes `performance.now()` corrigé du retard de la première image (tâche 8) ; les repères sont donc en secondes depuis la première image du film.

- [ ] **Step 7 : tests**

Run : `cd studio && node --test test/geometry.test.mjs test/integration/runner.test.mjs` — Expected : tous PASS. Ouvrir `01-ouvrir.png` d'un essai (relancer le test captures avec un `captureDir` fixe dans `studio/out/essai-runner/` si besoin) : encadré rouge autour de « Paramètres », panneau de gauche flouté, pas de curseur.

- [ ] **Step 8 : commit**

```bash
git add studio/lib/geometry.mjs studio/lib/overlay.mjs studio/lib/runner.mjs studio/test/geometry.test.mjs studio/test/integration/runner.test.mjs studio/test/fixtures/app.html studio/test/fixtures/scenario.yml
git commit -m "Studio : moteur de scénario, calque (curseur, masques, encadré) et remise en état garantie

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8 : enregistrement et commande de tournage

**Files :**
- Create : `studio/lib/recorder.mjs`, `studio/bin/tournage.mjs`, `studio/test/recorder.test.mjs`, `studio/test/integration/recorder.test.mjs`

**Interfaces :**
- Consumes : `runScenario`, `RemiseEnEtatError` (tâche 7) ; `openBrowser`, `ensureSession`, `SessionExpiree`, `startXvfb` (tâche 6) ; `loadScenario`, `localiser` (tâche 4) ; `outDir`, `captureDir` (tâche 4)
- Produces : `parseFrame(line) → number | undefined` ; `createRecorder({ display, screen, fps, file }) → { actif, start() → Promise<ms>, stop() → Promise<void> }` ; commande `npm run tournage -- <scenario> --langue fr|en --mode repetition|captures|film [--voix]` qui écrit `out/<scénario>/<langue>/rush.mp4` et `reperes.json` (film) ou les captures dans le dossier de la page (captures). Codes de sortie : 0 succès, 1 échec, 2 remise en état échouée, 3 session expirée.

- [ ] **Step 1 : test unitaire (échec attendu)**

```js
// studio/test/recorder.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrame } from '../lib/recorder.mjs';

test('parseFrame lit le compteur d’images de ffmpeg', () => {
	assert.equal(parseFrame('frame=   12 fps=0.0 q=0.0 size=0kB time=00:00:00.40'), 12);
	assert.equal(parseFrame('Input #0, x11grab, from ":99":'), undefined);
});
```

Run : `cd studio && node --test test/recorder.test.mjs` — Expected : FAIL.

- [ ] **Step 2 : implémenter l'enregistreur**

```js
// studio/lib/recorder.mjs
// Filme l'écran virtuel avec ffmpeg (x11grab). start() rend l'instant (performance.now, ms) de la première image.
import { spawn } from 'node:child_process';
import { once } from 'node:events';

export const parseFrame = (line) => {
	const m = /frame=\s*(\d+)/.exec(line);
	return m ? Number(m[1]) : undefined;
};

export function createRecorder({ display, screen, fps, file }) {
	let proc;
	return {
		get actif() {
			return Boolean(proc);
		},
		async start() {
			proc = spawn('ffmpeg', ['-y', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(fps), '-video_size', `${screen.width}x${screen.height}`, '-i', `${display}.0`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'ignore', 'pipe'] });
			return new Promise((resolve, reject) => {
				proc.once('exit', (code) => reject(new Error(`ffmpeg s'est arrêté avant de filmer (code ${code})`)));
				proc.stderr.on('data', (chunk) => {
					const frames = parseFrame(String(chunk));
					if (frames > 0) resolve(performance.now() - (frames / fps) * 1000);
				});
			});
		},
		async stop() {
			if (!proc) return;
			const p = proc;
			proc = undefined;
			p.stdin.end('q');
			if (p.exitCode === null) await once(p, 'exit');
		},
	};
}
```

- [ ] **Step 3 : test d'intégration**

```js
// studio/test/integration/recorder.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startXvfb, stopProcess } from '../../lib/display.mjs';
import { createRecorder } from '../../lib/recorder.mjs';

test('filme 2 secondes de l’écran virtuel en 1920×1080', async () => {
	const xvfb = await startXvfb({ display: ':98' });
	const file = join(await mkdtemp(join(tmpdir(), 'kb-rec-')), 'rush.mp4');
	const rec = createRecorder({ display: ':98', screen: { width: 1920, height: 1080 }, fps: 30, file });
	try {
		const t0 = await rec.start();
		assert.ok(t0 <= performance.now());
		await new Promise((r) => setTimeout(r, 2000));
		await rec.stop();
		const [w, h, d] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'csv=p=0:nk=1', file]).toString().trim().split(/[\n,]/);
		assert.deepEqual([w, h], ['1920', '1080']);
		assert.ok(Math.abs(Number(d) - 2) < 0.6, `durée ${d}`);
	} finally {
		await rec.stop();
		await stopProcess(xvfb);
	}
});
```

Run : `cd studio && node --test test/recorder.test.mjs test/integration/recorder.test.mjs` — Expected : PASS.

- [ ] **Step 4 : commande de tournage**

```js
// studio/bin/tournage.mjs
// npm run tournage -- mail/message-absence --langue fr --mode repetition|captures|film [--voix]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { captureDir, DISPLAY, FPS, outDir, SCREEN } from '../lib/config.mjs';
import { startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, openBrowser, SessionExpiree } from '../lib/browser.mjs';
import { OVERLAY_SCRIPT } from '../lib/overlay.mjs';
import { createRecorder } from '../lib/recorder.mjs';
import { RemiseEnEtatError, runScenario } from '../lib/runner.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, mode: { type: 'string', default: 'repetition' }, voix: { type: 'boolean', default: false } } });
const [id] = positionals;
if (!id || !['fr', 'en'].includes(values.langue) || !['repetition', 'captures', 'film'].includes(values.mode)) {
	console.error('Usage : npm run tournage -- <module/action> --langue fr|en --mode repetition|captures|film [--voix]');
	process.exit(1);
}
const scenario = await loadScenario(id);
const locale = values.langue;
const sortie = outDir(id, locale);
await mkdir(sortie, { recursive: true });
const durees = values.voix ? Object.fromEntries(Object.entries(JSON.parse(await readFile(join(sortie, 'voix.json'), 'utf8'))).map(([k, v]) => [k, v.duree])) : {};

const controller = new AbortController();
process.once('SIGINT', () => controller.abort(new Error('Tournage interrompu (Ctrl+C)')));
const xvfb = await startXvfb();
let code = 0;
const { context, page } = await openBrowser({ url: scenario.url, mode: 'tournage', locale, initScript: OVERLAY_SCRIPT });
try {
	await ensureSession(page, scenario.url);
	console.log(`${id} (${locale}, ${values.mode})`);
	const recorder = values.mode === 'film' ? createRecorder({ display: DISPLAY, screen: SCREEN, fps: FPS, file: join(sortie, 'rush.mp4') }) : undefined;
	const reperes = await runScenario({ page, scenario, locale, mode: values.mode, recorder, durees, captureDir: captureDir(localiser(scenario.page, locale)), signal: controller.signal });
	if (values.mode === 'film') await writeFile(join(sortie, 'reperes.json'), JSON.stringify(reperes, null, '\t'));
	console.log('Terminé, remise en état faite.');
} catch (error) {
	console.error(error instanceof RemiseEnEtatError ? `\n!!! ${error.message}\n` : error.message);
	code = error instanceof RemiseEnEtatError ? 2 : error instanceof SessionExpiree ? 3 : 1;
} finally {
	await context.close().catch(() => {});
	await stopProcess(xvfb);
}
process.exit(code);
```

- [ ] **Step 5 : essai de bout en bout sur la page de test**

Créer temporairement `studio/scenarios/essai/absence.yml` en copiant `studio/test/fixtures/scenario.yml`, avec `url: file://<chemin absolu de studio/test/fixtures/app.html>`, et `page: { fr: /fr/_essai-studio/, en: /en/_essai-studio/ }`. `ensureSession` compare des hôtes vides : il passe. Run :

```bash
cd studio && npm run tournage -- essai/absence --mode film && ffprobe -v error -show_entries format=duration -of csv=p=0 out/essai/absence/fr/rush.mp4 && node -e "const r=require('./out/essai/absence/fr/reperes.json');console.log(r.etapes.map(e=>[e.id,e.debut.toFixed(2),e.fin.toFixed(2)]))"
```

Expected : durée ≥ 0,8 s ; quatre repères croissants. Supprimer ensuite `studio/scenarios/essai/` et `src/content/docs/fr/_essai-studio/` s'il a été créé.

- [ ] **Step 6 : commit**

```bash
git add studio/lib/recorder.mjs studio/bin/tournage.mjs studio/test/recorder.test.mjs studio/test/integration/recorder.test.mjs
git commit -m "Studio : enregistrement ffmpeg et commande de tournage

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9 : explorer l'écran « message d'absence » et écrire le scénario

Tâche avec Michel. Aucune modification du compte : on navigue et on lit, sans jamais cliquer sur un bouton qui enregistre.

**Files :**
- Create : `studio/bin/explorer.mjs`, `studio/scenarios/mail/message-absence.yml`

**Interfaces :**
- Consumes : `openBrowser`, `ensureSession`, `startXvfb` (tâche 6) ; `OVERLAY_SCRIPT` (tâche 7)
- Produces : `npm run explorer -- <url> --langue fr|en [--clic "role:Nom"]… [--sortie nom]` → `out/exploration/<nom>/NN.png` et `NN.json` (arbre d'accessibilité de l'écran après chaque clic) ; le scénario validé par Michel.

- [ ] **Step 1 : commande d'exploration**

```js
// studio/bin/explorer.mjs
// Lecture seule : ouvre une application, enchaîne des clics de navigation, et après chacun enregistre
// une capture et l'arbre d'accessibilité (rôles, libellés, positions) pour écrire le scénario.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { OUT_DIR } from '../lib/config.mjs';
import { startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, openBrowser } from '../lib/browser.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, clic: { type: 'string', multiple: true, default: [] }, sortie: { type: 'string', default: 'exploration' } } });
const [url] = positionals;
const dir = join(OUT_DIR, 'exploration', values.sortie, values.langue);
await mkdir(dir, { recursive: true });
const xvfb = await startXvfb();
const { context, page } = await openBrowser({ url, mode: 'tournage', locale: values.langue });
const relever = async (n) => {
	await page.waitForTimeout(1200);
	await page.screenshot({ path: join(dir, `${String(n).padStart(2, '0')}.png`) });
	await writeFile(join(dir, `${String(n).padStart(2, '0')}.yml`), await page.locator('body').ariaSnapshot());
};
try {
	await ensureSession(page, url);
	await relever(0);
	for (const [i, clic] of values.clic.entries()) {
		const [role, ...nom] = clic.split(':');
		await page.getByRole(role, { name: nom.join(':'), exact: true }).first().click();
		await relever(i + 1);
	}
	console.log(`Relevés dans ${dir}`);
} finally {
	await context.close();
	await stopProcess(xvfb);
}
```

- [ ] **Step 2 : relever l'écran de départ**

Run : `cd studio && npm run explorer -- https://mail-ng.linagora.com/ --langue fr --sortie message-absence`
Lire `00.png` et `00.yml`. Repérer le chemin vers le réglage du message d'absence (menu du compte, paramètres…). Relancer avec des `--clic` successifs (uniquement des liens, onglets ou entrées de menu) jusqu'à l'écran du message d'absence ; noter chaque libellé exact.

- [ ] **Step 3 : relever le même chemin en anglais**

Run : la même commande avec `--langue en` et les mêmes clics traduits. Si l'interface reste en français malgré la langue du navigateur, noter le chemin du réglage de langue du compte et ses libellés : il servira de `preparation` (vers l'anglais) et de `remise_en_etat` (retour au français) pour le tournage anglais, à faire valider par Michel.

- [ ] **Step 4 : présenter à Michel ce que le scénario va modifier**

Lui montrer les captures de l'écran et la liste exacte des modifications : activation du message d'absence, dates (dans le futur si l'écran en propose ; sinon proposer et faire valider une autre façon d'éviter les réponses automatiques), texte du message, enregistrement, puis désactivation et vérification. **Attendre son accord explicite avant le step 6.**

- [ ] **Step 5 : écrire le scénario**

`studio/scenarios/mail/message-absence.yml`, au format de la tâche 4, avec les libellés relevés aux steps 2 et 3 (rien d'inventé) :
- `url: https://mail-ng.linagora.com/` ;
- `masques` : la liste des dossiers et leurs compteurs, la liste des messages et leurs aperçus, tout autre élément montrant des données réelles vu sur `00.png` (par rôle et libellé, sinon par rectangle) ;
- une étape par geste visible, chacune avec `titre` FR/EN et `voix` FR/EN (phrases courtes, à la deuxième personne du pluriel en français, impératif en anglais) ; `capture` sur les étapes qui figureront dans la page (une par étape numérotée de la page) ;
- `remise_en_etat` : désactivation, enregistrement, puis `verifier … coche: false` sur l'interrupteur.

Run : `cd studio && node -e "import('./lib/scenario.mjs').then(m=>m.loadScenario('mail/message-absence')).then(s=>console.log(s.etapes.length,'étapes OK'))"` — Expected : `N étapes OK`.

- [ ] **Step 6 : répétition sur le compte réel (après accord de Michel)**

Run : `cd studio && npm run tournage -- mail/message-absence --langue fr --mode repetition`
Expected : sortie `Terminé, remise en état faite.`, code 0. Puis contrôle indépendant : `npm run explorer -- https://mail-ng.linagora.com/ --langue fr --sortie controle --clic …` (mêmes clics) et lecture de la capture finale : message d'absence désactivé. En cas de code 2, prévenir Michel immédiatement et désactiver à la main avec lui.

- [ ] **Step 7 : commit**

```bash
git add studio/bin/explorer.mjs studio/scenarios/mail/message-absence.yml
git commit -m "Studio : exploration en lecture seule et scénario « message d'absence »

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10 : captures et page française

**Files :**
- Create : `src/content/docs/fr/modules/mail/message-absence/index.mdx` et ses captures `NN-*.png`
- Modify : `src/content/docs/fr/modules/mail/index.mdx`

**Interfaces :**
- Consumes : commande de tournage (tâche 8), scénario (tâche 9), `<ModuleActions>` (tâche 2), `check:images` (tâche 3)

- [ ] **Step 1 : captures**

Run : `cd studio && npm run tournage -- mail/message-absence --langue fr --mode captures`
Expected : code 0 ; fichiers `NN-*.png` dans `src/content/docs/fr/modules/mail/message-absence/`.

- [ ] **Step 2 : relecture des captures**

Ouvrir chaque PNG (outil Read). Pour chacune : la cible est encadrée ; aucune donnée réelle hors du nom et de l'avatar de Michel (pas d'objet de mail, d'expéditeur, de nom de dossier personnel, de compteur) ; rien de coupé d'important. Un défaut → corriger `masques`, `zone` ou `marge` du scénario et refaire le step 1.

- [ ] **Step 3 : écrire la page**

Gabarit (le texte des étapes reprend les libellés du scénario, mot pour mot ; une information absente de l'interface et des sources s'écrit `[À COMPLÉTER]`) :

```mdx
---
title: Activer un message d’absence
description: Prévenir automatiquement vos correspondants pendant vos absences.
audience: public
sidebar:
  order: 5
videos:
  - youtube: A_COMPLETER
    titre: { fr: "Activer un message d’absence", en: "Turn on an out-of-office message" }
---

import { Steps } from '@astrojs/starlight/components';
import Videos from '../../../../../../components/Videos.astro';

<Videos />

**En bref** : <chemin relevé, ex. « Paramètres › … »> · environ 1 minute.

<Steps>

1. <Étape 1, libellés exacts.>

   ![<Ce que montre la capture, ex. « Le menu du compte, avec l’entrée … encadrée »>](./01-….png)

2. …

</Steps>

:::tip[Bon à savoir]
<Uniquement ce que l’écran montre (ex. les dates proposées) ; sinon supprimer l’encadré.>
:::
```

Attention à la profondeur : la page est à `fr/modules/mail/message-absence/index.mdx`, soit un niveau de plus que la page Mail — six `../` jusqu'à `src/`, vérifier avec `ls src/content/docs/fr/modules/mail/message-absence/../../../../../../components/Videos.astro`.

- [ ] **Step 4 : page Mail**

Dans `src/content/docs/fr/modules/mail/index.mdx` : retirer l'entrée vidéo « Activer un message d’absence » de `videos` ; ajouter l'import `import ModuleActions from '../../../../../components/ModuleActions.astro';` et, après `</Essentiel>` :

```mdx
## Que voulez-vous faire ?

<ModuleActions module="mail" />
```

- [ ] **Step 5 : contrôles**

Run : `npm run check` — Expected : tests, `check:images`, `astro check`, fuite, liens : tout OK. Puis `npm run build:public && grep -o 'message-absence/' dist/public/fr/modules/mail/index.html | head -2` (la grille pointe vers la page) et `grep -c "Activer un message" dist/public/fr/videos/index.html` (la vidéo reste dans la vidéothèque, en « Bientôt disponible »).

- [ ] **Step 6 : validation de Michel**

Lancer `npm run dev -- --host 0.0.0.0` et lui rappeler le tunnel `ssh -L 4321:localhost:4321 <user>@<vps>` ; page `http://localhost:4321/fr/modules/mail/message-absence/`. **Attendre sa validation des captures et du texte avant le commit.** Arrêter le serveur ensuite.

- [ ] **Step 7 : commit**

```bash
git add src/content/docs/fr/modules/mail/
git commit -m "Mail : page « Activer un message d'absence » avec ses captures

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11 : chronologie, sous-titres et composition

**Files :**
- Create : `studio/lib/timeline.mjs`, `studio/lib/composition.mjs`, `studio/test/timeline.test.mjs`, `studio/test/composition.test.mjs`

**Interfaces :**
- Consumes : `Reperes` (tâche 7), `zoomFor` (tâche 7), constats HyperFrames (tâche 5)
- Produces :
  - `buildTimeline({ reperes, dureeRush, intro = 3, outro = 3, voix = {} }) → Timeline` avec `Timeline = { total, intro, ecran: { debut, duree }, fin: { debut, duree }, etapes: [{ id, numero, titre, debut, fin, cible?, voix?: { fichier, debut, duree, texte } }] }` (temps du montage, en secondes)
  - `toVtt(timeline) → string`
  - `buildComposition({ timeline, ecran, titre, module: { nom, couleur }, adresse, locale }) → string` (HTML)

- [ ] **Step 1 : tests de chronologie (échec attendu)**

```js
// studio/test/timeline.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, toVtt } from '../lib/timeline.mjs';

const reperes = {
	etapes: [
		{ id: 'a', numero: 1, titre: 'Ouvrez', voix: 'Ouvrez les paramètres.', debut: 0.2, fin: 2.5, cible: { x: 0, y: 0, width: 10, height: 10 } },
		{ id: 'b', numero: 2, titre: 'Activez', debut: 2.5, fin: 5 },
	],
};

test('décale les étapes de la durée d’ouverture et place la fin après le rush', () => {
	const t = buildTimeline({ reperes, dureeRush: 5.4, voix: { a: { fichier: 'voix-a.wav', duree: 1.8 } } });
	assert.equal(t.total, 11.4);
	assert.deepEqual(t.ecran, { debut: 3, duree: 5.4 });
	assert.deepEqual(t.fin, { debut: 8.4, duree: 3 });
	assert.deepEqual([t.etapes[0].debut, t.etapes[0].fin], [3.2, 5.5]);
	assert.deepEqual(t.etapes[0].voix, { fichier: 'voix-a.wav', debut: 3.4, duree: 1.8, texte: 'Ouvrez les paramètres.' });
	assert.equal(t.etapes[1].voix, undefined);
});

test('toVtt : texte de la voix sinon titre numéroté, sans chevauchement', () => {
	const vtt = toVtt(buildTimeline({ reperes, dureeRush: 5.4, voix: { a: { fichier: 'voix-a.wav', duree: 1.8 } } }));
	assert.equal(
		vtt,
		'WEBVTT\n\n1\n00:00:03.400 --> 00:00:05.500\nOuvrez les paramètres.\n\n2\n00:00:05.500 --> 00:00:08.000\n2. Activez\n'
	);
});

test('toVtt formate les heures au-delà d’une minute', () => {
	const t = buildTimeline({ reperes: { etapes: [{ id: 'x', numero: 1, titre: 'Long', debut: 60, fin: 61.25 }] }, dureeRush: 62 });
	assert.match(toVtt(t), /00:01:03\.000 --> 00:01:04\.250/);
});
```

Run : `cd studio && node --test test/timeline.test.mjs` — Expected : FAIL.

- [ ] **Step 2 : implémenter**

```js
// studio/lib/timeline.mjs
// Chronologie du montage (ouverture, écran filmé, fin) et sous-titres WebVTT calés sur les étapes.
const r3 = (n) => Math.round(n * 1000) / 1000;

export function buildTimeline({ reperes, dureeRush, intro = 3, outro = 3, voix = {} }) {
	const etapes = reperes.etapes.map((e) => ({
		id: e.id,
		numero: e.numero,
		titre: e.titre,
		debut: r3(intro + e.debut),
		fin: r3(intro + e.fin),
		cible: e.cible,
		voix: voix[e.id] ? { fichier: voix[e.id].fichier, debut: r3(intro + e.debut + 0.2), duree: voix[e.id].duree, texte: e.voix } : undefined,
	}));
	return { total: r3(intro + dureeRush + outro), intro, ecran: { debut: intro, duree: dureeRush }, fin: { debut: r3(intro + dureeRush), duree: outro }, etapes };
}

const horodatage = (s) => {
	const ms = Math.round(s * 1000);
	const p = (n, w = 2) => String(n).padStart(w, '0');
	return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
};

export function toVtt(timeline) {
	const cues = timeline.etapes.map((e, i) => {
		const debut = e.voix?.debut ?? e.debut;
		const suivante = timeline.etapes[i + 1];
		const fin = Math.min(e.fin, suivante ? (suivante.voix?.debut ?? suivante.debut) : e.fin);
		return `${i + 1}\n${horodatage(debut)} --> ${horodatage(fin)}\n${e.voix?.texte ?? `${e.numero}. ${e.titre}`}\n`;
	});
	return `WEBVTT\n\n${cues.join('\n')}`;
}
```

Run : `cd studio && node --test test/timeline.test.mjs` — Expected : 3 PASS.

- [ ] **Step 3 : tests de composition (échec attendu)**

```js
// studio/test/composition.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildComposition } from '../lib/composition.mjs';
import { buildTimeline } from '../lib/timeline.mjs';

const timeline = buildTimeline({
	reperes: { etapes: [{ id: 'a', numero: 1, titre: 'Ouvrez <les> paramètres', voix: 'x', debut: 0.2, fin: 2.5, cible: { x: 940, y: 520, width: 40, height: 40 } }] },
	dureeRush: 3,
	voix: { a: { fichier: 'voix-a.wav', duree: 1.5 } },
});
const html = buildComposition({ timeline, ecran: { width: 1920, height: 1080 }, titre: 'Activer un message d’absence', module: { nom: 'Twake Mail', couleur: '#e2001a' }, adresse: 'academy.example/fr/modules/mail/message-absence/', locale: 'fr' });

test('racine, durée totale et blocs datés', () => {
	assert.match(html, /data-composition-id="root"[^>]*data-duration="9"/);
	assert.match(html, /id="intro" class="clip[^"]*"[^>]*data-start="0" data-duration="3"/);
	assert.match(html, /<video id="rush" src="assets\/rush\.mp4" data-start="3" data-duration="3"/);
	assert.match(html, /id="fin" class="clip[^"]*"[^>]*data-start="6" data-duration="3"/);
});

test('titre d’étape échappé et daté, voix datée', () => {
	assert.match(html, /id="titre-a" class="clip titre" data-start="3.2" data-duration="2.3"/);
	assert.ok(html.includes('Ouvrez &lt;les&gt; paramètres'));
	assert.match(html, /<audio id="voix-a" src="assets\/voix-a\.wav" data-start="3.4" data-duration="1.5"/);
});

test('zoom GSAP vers la cible puis retour, chronologie enregistrée', () => {
	assert.ok(html.includes("tl.to('#zoom', { x: -576, y: -324, scale: 1.6"));
	assert.ok(html.includes("window.__timelines['root'] = tl"));
	assert.ok(!/https?:\/\/(?!academy)/.test(html), 'aucune ressource distante');
});
```

Run : `cd studio && node --test test/composition.test.mjs` — Expected : FAIL.

- [ ] **Step 4 : implémenter la composition**

Reprendre exactement le motif validé à la tâche 5 (si la tâche 5 a retenu la variante « zoom sur `#ecran` », remplacer `#zoom` par `#ecran` ici et dans le test).

```js
// studio/lib/composition.mjs
// HTML HyperFrames du montage : ouverture, écran filmé avec zooms vers chaque cible, titres d'étapes, voix, fin.
import { zoomFor } from './geometry.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => String(Math.round(v * 1000) / 1000);

export function buildComposition({ timeline, ecran, titre, module, adresse, locale }) {
	const t = timeline;
	const zooms = t.etapes
		.filter((e) => e.cible)
		.map((e) => {
			const z = zoomFor(e.cible, ecran);
			if (z.scale === 1) return '';
			const entree = Math.max(t.ecran.debut, e.debut);
			const sortie = Math.max(entree + 0.9, e.fin - 0.8);
			return `\ttl.to('#zoom', { x: ${z.x}, y: ${z.y}, scale: ${z.scale}, duration: 0.8, ease: 'power2.inOut' }, ${n(entree)});\n\ttl.to('#zoom', { x: 0, y: 0, scale: 1, duration: 0.8, ease: 'power2.inOut' }, ${n(sortie)});`;
		})
		.filter(Boolean);
	const titres = t.etapes.map((e) => `\ttl.from('#titre-${e.id}', { opacity: 0, y: 24, duration: 0.4 }, ${n(e.debut)});`);
	return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<style>
	@font-face { font-family: 'Inter'; src: url(assets/inter-400.woff2); font-weight: 400; }
	@font-face { font-family: 'Inter Tight'; src: url(assets/inter-tight-600.woff2); font-weight: 600; }
	html, body { margin: 0; background: #0a204a; }
	#root { position: relative; width: ${ecran.width}px; height: ${ecran.height}px; overflow: hidden; isolation: isolate; font-family: 'Inter'; }
	.clip { position: absolute; inset: 0; }
	#zoom { position: absolute; inset: 0; transform-origin: 0 0; }
	#zoom video { width: ${ecran.width}px; height: ${ecran.height}px; display: block; }
	.carton { display: grid; place-content: center; justify-items: center; gap: 28px; background: #0a204a; color: #fff; text-align: center; }
	.carton img { height: 72px; }
	.module { display: inline-flex; align-items: center; gap: 14px; font: 600 30px 'Inter Tight'; }
	.module::before { content: ''; width: 18px; height: 18px; border-radius: 50%; background: ${esc(module.couleur)}; }
	.carton h1 { margin: 0; max-width: 1400px; font: 600 76px/1.1 'Inter Tight'; }
	.carton p { margin: 0; font-size: 34px; opacity: .85; }
	.titre { inset: auto 0 56px; display: flex; justify-content: center; }
	.titre span { padding: 14px 30px; border-radius: 999px; background: rgba(10, 32, 74, .92); color: #fff; font: 600 38px 'Inter Tight'; box-shadow: 0 12px 40px -12px rgba(0,0,0,.5); }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="root" data-start="0" data-width="${ecran.width}" data-height="${ecran.height}" data-duration="${n(t.total)}">
	<section id="intro" class="clip carton" data-start="0" data-duration="${n(t.intro)}" data-track-index="0">
		<img src="assets/twake-logo.png" alt="">
		<span class="module">${esc(module.nom)}</span>
		<h1>${esc(titre)}</h1>
	</section>
	<div id="ecran" class="clip" data-start="${n(t.ecran.debut)}" data-duration="${n(t.ecran.duree)}" data-track-index="1">
		<div id="zoom"><video id="rush" src="assets/rush.mp4" data-start="${n(t.ecran.debut)}" data-duration="${n(t.ecran.duree)}" muted playsinline></video></div>
	</div>
${t.etapes.map((e) => `\t<div id="titre-${e.id}" class="clip titre" data-start="${n(e.debut)}" data-duration="${n(e.fin - e.debut)}" data-track-index="2"><span>${e.numero}. ${esc(e.titre)}</span></div>`).join('\n')}
${t.etapes.filter((e) => e.voix).map((e) => `\t<audio id="voix-${e.id}" src="assets/${esc(e.voix.fichier)}" data-start="${n(e.voix.debut)}" data-duration="${n(e.voix.duree)}" data-track-index="3"></audio>`).join('\n')}
	<section id="fin" class="clip carton" data-start="${n(t.fin.debut)}" data-duration="${n(t.fin.duree)}" data-track-index="0">
		<img src="assets/twake-logo.png" alt="">
		<p>${esc(adresse)}</p>
	</section>
</div>
<script>
	const tl = gsap.timeline({ paused: true });
${[...zooms, ...titres].join('\n')}
	window.__timelines = window.__timelines || {};
	window.__timelines['root'] = tl;
</script>
</body>
</html>
`;
}
```

Run : `cd studio && node --test test/timeline.test.mjs test/composition.test.mjs` — Expected : 6 PASS.

- [ ] **Step 5 : commit**

```bash
git add studio/lib/timeline.mjs studio/lib/composition.mjs studio/test/timeline.test.mjs studio/test/composition.test.mjs
git commit -m "Studio : chronologie du montage, sous-titres WebVTT et composition HyperFrames

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12 : montage et vidéo française sans voix

**Files :**
- Create : `studio/bin/montage.mjs`

**Interfaces :**
- Consumes : `buildTimeline`, `toVtt`, `buildComposition` (tâche 11) ; `loadScenario`, `localiser` (tâche 4) ; `outDir` ; `out/<scénario>/<langue>/rush.mp4`, `reperes.json`, `voix.json` (facultatif, tâche 13)
- Produces : `npm run montage -- <scénario> --langue fr|en [--voix] [--brouillon]` → `out/<scénario>/<langue>/video.mp4`, `sous-titres.vtt`, `miniature.png`

- [ ] **Step 1 : commande de montage**

Le nom et la couleur du module viennent de `src/data/modules.ts` ; ce fichier est en TypeScript : les lire par une expression régulière plutôt que de l'importer. Forme d'une entrée : `key: 'mail',` puis `product: { fr: 'Twake Mail', en: 'Twake Mail' },` puis `color: '#1971C2',`.

```js
// studio/bin/montage.mjs
// npm run montage -- mail/message-absence --langue fr [--voix] [--brouillon]
import { execFile } from 'node:child_process';
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { outDir, SCREEN, STUDIO_DIR } from '../lib/config.mjs';
import { buildComposition } from '../lib/composition.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';
import { buildTimeline, toVtt } from '../lib/timeline.mjs';

const run = promisify(execFile);
const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, voix: { type: 'boolean', default: false }, brouillon: { type: 'boolean', default: false } } });
const [id] = positionals;
const locale = values.langue;
const scenario = localiser(await loadScenario(id), locale);
const sortie = outDir(id, locale);
const projet = join(sortie, 'hf');

// Module : nom et couleur lus dans src/data/modules.ts (source unique du site).
const moduleKey = id.split('/')[0];
const modules = await readFile(join(STUDIO_DIR, '..', 'src', 'data', 'modules.ts'), 'utf8');
const bloc = modules.slice(modules.indexOf(`key: '${moduleKey}'`));
const couleur = /color:\s*'([^']+)'/.exec(bloc)?.[1];
const produit = /product:\s*\{\s*fr:\s*'([^']+)',\s*en:\s*'([^']+)'/.exec(bloc);
const nom = produit?.[locale === 'en' ? 2 : 1];
if (!couleur || !nom) throw new Error(`Module « ${moduleKey} » introuvable dans src/data/modules.ts (couleur ou nom).`);

const reperes = JSON.parse(await readFile(join(sortie, 'reperes.json'), 'utf8'));
const voix = values.voix ? JSON.parse(await readFile(join(sortie, 'voix.json'), 'utf8')) : {};
const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(sortie, 'rush.mp4')]);
const timeline = buildTimeline({ reperes, dureeRush: Number(stdout.trim()), voix });

await rm(projet, { recursive: true, force: true });
await mkdir(join(projet, 'assets'), { recursive: true });
await cp(join(STUDIO_DIR, 'compositions', 'assets'), join(projet, 'assets'), { recursive: true });
await copyFile(join(STUDIO_DIR, 'node_modules', 'gsap', 'dist', 'gsap.min.js'), join(projet, 'assets', 'gsap.min.js'));
await copyFile(join(sortie, 'rush.mp4'), join(projet, 'assets', 'rush.mp4'));
for (const v of Object.values(voix)) await copyFile(join(sortie, 'voix', v.fichier), join(projet, 'assets', v.fichier));
const adresse = `Twake Academy · ${scenario.page}`;
await writeFile(join(projet, 'index.html'), buildComposition({ timeline, ecran: SCREEN, titre: scenario.titre, module: { nom, couleur }, adresse, locale }));
await writeFile(join(sortie, 'sous-titres.vtt'), toVtt(timeline));

const hf = (...args) => run('npx', ['--prefix', STUDIO_DIR, 'hyperframes', ...args], { cwd: projet, maxBuffer: 64 * 1024 * 1024 });
await hf('lint');
await hf('render', '--quality', values.brouillon ? 'draft' : 'high', '--output', join(sortie, 'video.mp4'));
await run('ffmpeg', ['-y', '-v', 'error', '-ss', '1.5', '-i', join(sortie, 'video.mp4'), '-frames:v', '1', join(sortie, 'miniature.png')]);
console.log(`Vidéo : ${join(sortie, 'video.mp4')}\nSous-titres : ${join(sortie, 'sous-titres.vtt')}\nMiniature : ${join(sortie, 'miniature.png')}`);
```

Si la tâche 5 a relevé des fichiers de projet requis (`studio/compositions/scaffold/`), ajouter leur copie dans `projet` juste après `mkdir`.

- [ ] **Step 2 : film et montage brouillon**

```bash
cd studio && npm run tournage -- mail/message-absence --langue fr --mode film && npm run montage -- mail/message-absence --langue fr --brouillon
```

Expected : codes 0 ; `video.mp4`, `sous-titres.vtt`, `miniature.png`.

- [ ] **Step 3 : relecture image par image**

```bash
mkdir -p studio/out/mail/message-absence/fr/images && ffmpeg -v error -i studio/out/mail/message-absence/fr/video.mp4 -vf fps=1/2 studio/out/mail/message-absence/fr/images/%03d.png
```

Ouvrir chaque image (outil Read). Contrôler : aucune donnée réelle hors du nom et de l'avatar ; les zooms visent la bonne zone sans bord noir ; titres lisibles ; ouverture et fin conformes à la charte. Lire `sous-titres.vtt` : un sous-titre par étape, dans l'ordre. Un défaut de masquage → corriger le scénario et refaire le step 2.

- [ ] **Step 4 : rendu final et validation de Michel**

Run : `cd studio && npm run montage -- mail/message-absence --langue fr`. Donner à Michel la commande pour récupérer la vidéo sur son Mac : `scp <user>@<vps>:~/work/twake-academy/studio/out/mail/message-absence/fr/video.mp4 .` **Attendre sa validation** (rythme, zooms, habillage). Ses retours se traduisent en réglages (durées d'étapes dans le scénario, constantes de `zoomFor` ou de `buildComposition`), puis nouveau film et montage.

- [ ] **Step 5 : commit**

```bash
git add studio/bin/montage.mjs
git commit -m "Studio : commande de montage (vidéo, sous-titres, miniature)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13 : voix Gradium

**Files :**
- Create : `studio/lib/gradium.mjs`, `studio/lib/voice.mjs`, `studio/bin/voix.mjs`, `studio/test/gradium.test.mjs`, `studio/test/voice.test.mjs`

**Interfaces :**
- Consumes : `loadScenario`, `localiser`, `outDir`, `GRADIUM_KEY_FILE`, `VOICES_FILE`, `ensureSecretsDir` (tâche 4)
- Produces :
  - `tts({ apiKey, voiceId, text, fetchImpl? }) → Promise<Buffer>` (WAV) ; `createVoice({ apiKey, file, name, language, fetchImpl? }) → Promise<string>` (uid)
  - `voiceFileName(voiceId, text) → string` ; `synthesizeSteps({ steps, voiceId, apiKey, dir, tts?, duration? }) → Promise<Record<id, { fichier, duree }>>`
  - `npm run voix -- cloner <fichier.wav> --langue fr --nom "…"` · `definir --langue en --voix <uid>` · `essai --langue fr|en --texte "…"` · `generer <scénario> --langue fr|en`

- [ ] **Step 1 : tests du client (échec attendu)**

```js
// studio/test/gradium.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createVoice, tts } from '../lib/gradium.mjs';

test('tts envoie la requête documentée et rend l’audio', async () => {
	let appel;
	const fetchImpl = async (url, init) => {
		appel = { url, init };
		return new Response(new Uint8Array([82, 73, 70, 70]), { status: 200, headers: { 'content-type': 'audio/wav' } });
	};
	const audio = await tts({ apiKey: 'gd_x', voiceId: 'v1', text: 'Bonjour', fetchImpl });
	assert.equal(appel.url, 'https://api.gradium.ai/api/speech/tts');
	assert.equal(appel.init.headers['x-api-key'], 'gd_x');
	assert.deepEqual(JSON.parse(appel.init.body), { text: 'Bonjour', voice_id: 'v1', output_format: 'wav', only_audio: true });
	assert.equal(audio.toString('latin1'), 'RIFF');
});

test('tts : une erreur HTTP remonte avec son message, sans la clé', async () => {
	const fetchImpl = async () => new Response('quota dépassé', { status: 429 });
	await assert.rejects(tts({ apiKey: 'gd_secret', voiceId: 'v1', text: 'x', fetchImpl }), (e) => /429/.test(e.message) && /quota/.test(e.message) && !e.message.includes('gd_secret'));
});

test('createVoice envoie le formulaire et rend l’uid', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-voix-'));
	const file = join(dir, 'echantillon.wav');
	await writeFile(file, 'RIFF');
	let form;
	const fetchImpl = async (url, init) => {
		assert.equal(url, 'https://api.gradium.ai/api/voices/');
		form = init.body;
		return new Response(JSON.stringify({ uid: 'voix-123', error: null }), { status: 201 });
	};
	assert.equal(await createVoice({ apiKey: 'k', file, name: 'Michel', language: 'fr', fetchImpl }), 'voix-123');
	assert.equal(form.get('language'), 'fr');
	assert.equal(form.get('name'), 'Michel');
	assert.equal(form.get('audio_file').name, 'echantillon.wav');
});

test('createVoice : réponse sans uid → erreur explicite', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-voix-'));
	const file = join(dir, 'e.wav');
	await writeFile(file, 'RIFF');
	const fetchImpl = async () => new Response(JSON.stringify({ uid: null, error: 'échantillon trop court' }), { status: 201 });
	await assert.rejects(createVoice({ apiKey: 'k', file, name: 'M', language: 'fr', fetchImpl }), /trop court/);
});
```

Run : `cd studio && node --test test/gradium.test.mjs` — Expected : FAIL.

- [ ] **Step 2 : implémenter le client**

```js
// studio/lib/gradium.mjs
// Client REST Gradium (https://docs.gradium.ai) : synthèse vocale et clonage de voix.
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const API = 'https://api.gradium.ai/api';

async function echec(res, quoi) {
	return new Error(`Gradium ${quoi} : HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
}

export async function tts({ apiKey, voiceId, text, fetchImpl = fetch }) {
	const res = await fetchImpl(`${API}/speech/tts`, {
		method: 'POST',
		headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json' },
		body: JSON.stringify({ text, voice_id: voiceId, output_format: 'wav', only_audio: true }),
	});
	if (!res.ok) throw await echec(res, 'synthèse');
	return Buffer.from(await res.arrayBuffer());
}

export async function createVoice({ apiKey, file, name, language, fetchImpl = fetch }) {
	const form = new FormData();
	form.set('audio_file', new Blob([await readFile(file)]), basename(file));
	form.set('name', name);
	form.set('language', language);
	const res = await fetchImpl(`${API}/voices/`, { method: 'POST', headers: { 'x-api-key': apiKey }, body: form });
	if (!res.ok) throw await echec(res, 'clonage');
	const json = await res.json();
	if (!json.uid) throw new Error(`Gradium clonage : ${json.error ?? 'réponse sans identifiant de voix'}`);
	return json.uid;
}
```

Run : `cd studio && node --test test/gradium.test.mjs` — Expected : 4 PASS.

- [ ] **Step 3 : tests de la voix d'un scénario (échec attendu)**

```js
// studio/test/voice.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { synthesizeSteps, voiceFileName } from '../lib/voice.mjs';

test('voiceFileName dépend de la voix et du texte', () => {
	assert.equal(voiceFileName('v1', 'Bonjour'), voiceFileName('v1', 'Bonjour'));
	assert.notEqual(voiceFileName('v1', 'Bonjour'), voiceFileName('v2', 'Bonjour'));
	assert.match(voiceFileName('v1', 'Bonjour'), /^voix-[0-9a-f]{12}\.wav$/);
});

test('synthétise les étapes qui ont une voix, une seule fois grâce au cache', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'kb-voix-'));
	let appels = 0;
	const fauxTts = async () => (appels++, Buffer.from('RIFF'));
	const duration = async () => 1.25;
	const steps = [{ id: 'a', voix: 'Ouvrez.' }, { id: 'b' }, { id: 'c', voix: 'Activez.' }];
	const r1 = await synthesizeSteps({ steps, voiceId: 'v1', apiKey: 'k', dir, tts: fauxTts, duration });
	const r2 = await synthesizeSteps({ steps, voiceId: 'v1', apiKey: 'k', dir, tts: fauxTts, duration });
	assert.deepEqual(Object.keys(r1), ['a', 'c']);
	assert.equal(r1.a.duree, 1.25);
	assert.deepEqual(r1, r2);
	assert.equal(appels, 2);
	assert.equal((await readdir(dir)).length, 2);
});
```

Run : `cd studio && node --test test/voice.test.mjs` — Expected : FAIL.

- [ ] **Step 4 : implémenter**

```js
// studio/lib/voice.mjs
// Voix d'un scénario : un fichier WAV par étape, mis en cache par (voix, texte), avec sa durée.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { tts as gradiumTts } from './gradium.mjs';

export const voiceFileName = (voiceId, text) => `voix-${createHash('sha256').update(`${voiceId}\n${text}`).digest('hex').slice(0, 12)}.wav`;

export async function audioDuration(file) {
	const { stdout } = await promisify(execFile)('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
	return Math.round(Number(stdout.trim()) * 1000) / 1000;
}

export async function synthesizeSteps({ steps, voiceId, apiKey, dir, tts = gradiumTts, duration = audioDuration }) {
	await mkdir(dir, { recursive: true });
	const result = {};
	for (const step of steps) {
		if (!step.voix) continue;
		const fichier = voiceFileName(voiceId, step.voix);
		const path = join(dir, fichier);
		if (!existsSync(path)) await writeFile(path, await tts({ apiKey, voiceId, text: step.voix }));
		result[step.id] = { fichier, duree: await duration(path) };
	}
	return result;
}
```

Run : `cd studio && node --test test/voice.test.mjs` — Expected : 2 PASS.

- [ ] **Step 5 : commande `voix`**

```js
// studio/bin/voix.mjs
// npm run voix -- cloner <echantillon.wav> --langue fr --nom "Michel Maudet"
// npm run voix -- definir --langue en --voix <uid>
// npm run voix -- essai --langue fr --texte "Bonjour"
// npm run voix -- generer mail/message-absence --langue fr
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ensureSecretsDir, GRADIUM_KEY_FILE, outDir, OUT_DIR, VOICES_FILE } from '../lib/config.mjs';
import { createVoice, tts } from '../lib/gradium.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';
import { synthesizeSteps } from '../lib/voice.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' }, nom: { type: 'string' }, voix: { type: 'string' }, texte: { type: 'string' } } });
const [commande, arg] = positionals;
await ensureSecretsDir();
if (!existsSync(GRADIUM_KEY_FILE)) throw new Error(`Clé Gradium absente : ${GRADIUM_KEY_FILE} (à créer par Michel, droits 600).`);
const apiKey = (await readFile(GRADIUM_KEY_FILE, 'utf8')).trim();
const voices = existsSync(VOICES_FILE) ? JSON.parse(await readFile(VOICES_FILE, 'utf8')) : {};
const enregistrer = () => writeFile(VOICES_FILE, JSON.stringify(voices, null, '\t'), { mode: 0o600 });
const voixDe = (langue) => voices[langue] ?? (() => { throw new Error(`Aucune voix pour « ${langue} » : npm run voix -- cloner … ou definir …`); })();

switch (commande) {
	case 'cloner':
		voices[values.langue] = await createVoice({ apiKey, file: arg, name: values.nom ?? 'Twake Academy', language: values.langue });
		await enregistrer();
		console.log(`Voix ${values.langue} créée et enregistrée.`);
		break;
	case 'definir':
		voices[values.langue] = values.voix;
		await enregistrer();
		console.log(`Voix ${values.langue} définie.`);
		break;
	case 'essai': {
		const fichier = join(OUT_DIR, `essai-voix-${values.langue}.wav`);
		await writeFile(fichier, await tts({ apiKey, voiceId: voixDe(values.langue), text: values.texte }));
		console.log(fichier);
		break;
	}
	case 'generer': {
		const scenario = localiser(await loadScenario(arg), values.langue);
		const dir = outDir(arg, values.langue);
		const resultat = await synthesizeSteps({ steps: scenario.etapes, voiceId: voixDe(values.langue), apiKey, dir: join(dir, 'voix') });
		await writeFile(join(dir, 'voix.json'), JSON.stringify(resultat, null, '\t'));
		console.log(Object.entries(resultat).map(([id, v]) => `  ${id} : ${v.duree} s`).join('\n'));
		break;
	}
	default:
		console.error('Commandes : cloner, definir, essai, generer');
		process.exit(1);
}
```

Les identifiants de voix ne sont jamais affichés : ils restent dans `voices.json`.

- [ ] **Step 6 : clé et échantillon (avec Michel)**

La clé est déjà en place (`~/.config/twake-academy-studio/gradium-api-key`, 600, vérifiée le 2026-11-14 par `GET /voices/` → 200). Si Michel la régénère, il remplace le contenu du fichier dans sa propre session SSH : `nano ~/.config/twake-academy-studio/gradium-api-key`. Il enregistre sur son Mac un échantillon d'environ 30 secondes, voix posée, pièce calme, en WAV ; puis `scp echantillon-fr.wav <user>@<vps>:~/work/twake-academy/studio/out/`.

- [ ] **Step 7 : cloner et écouter**

```bash
cd studio && npm run voix -- cloner out/echantillon-fr.wav --langue fr --nom "Michel Maudet (Twake Academy)"
npm run voix -- essai --langue fr --texte "Ouvrez les paramètres de Twake Mail, puis choisissez le message d’absence."
```

Michel écoute `out/essai-voix-fr.wav` (`scp`). Pour l'anglais, deux candidats à comparer avec lui : (a) le même clone, `npm run voix -- definir --langue en --voix <uid FR lu dans voices.json par Michel>` puis `essai --langue en` ; (b) une voix localisée créée par Michel dans Gradium Studio (Voice Localization) à partir de son clone, puis `definir --langue en --voix <uid>`. Il choisit ; l'identifiant retenu est dans `voices.json`.

- [ ] **Step 8 : vidéo française avec voix**

```bash
cd studio && npm run voix -- generer mail/message-absence --langue fr \
  && npm run tournage -- mail/message-absence --langue fr --mode film --voix \
  && npm run montage -- mail/message-absence --langue fr --voix
```

Vérifier que chaque étape dure au moins sa voix plus 0,6 s : `node -e "const r=require('./out/mail/message-absence/fr/reperes.json'),v=require('./out/mail/message-absence/fr/voix.json');for(const e of r.etapes)if(v[e.id])console.log(e.id,(e.fin-e.debut).toFixed(2),'≥',(v[e.id].duree+0.6).toFixed(2))"`. Relire les images (comme tâche 12, step 3) et les sous-titres (texte de la voix). **Validation de Michel.**

- [ ] **Step 9 : commit**

```bash
git add studio/lib/gradium.mjs studio/lib/voice.mjs studio/bin/voix.mjs studio/test/gradium.test.mjs studio/test/voice.test.mjs
git commit -m "Studio : voix de synthèse Gradium (clonage, synthèse en cache, durées d'étapes)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14 : version anglaise

**Files :**
- Create : `src/content/docs/en/modules/mail/message-absence/index.mdx` et ses captures
- Modify : `src/content/docs/en/modules/mail/index.mdx` ; éventuellement `studio/scenarios/mail/message-absence.yml` (réglage de langue, relevé à la tâche 9)

- [ ] **Step 1 : interface en anglais**

Si la tâche 9 a montré que l'application suit la langue du navigateur : rien à faire. Sinon, ajouter au scénario une `preparation` « passer l'interface en anglais » et, **en tête** de `remise_en_etat`, le retour au français avec une étape `verifier`, faire valider à Michel, puis `npm run tournage -- mail/message-absence --langue en --mode repetition`. Expected : code 0, interface de nouveau en français ensuite (contrôle avec `npm run explorer`).

- [ ] **Step 2 : captures, page, contrôles**

```bash
cd studio && npm run tournage -- mail/message-absence --langue en --mode captures
```

Relire les captures (comme tâche 10, step 2). Écrire `src/content/docs/en/modules/mail/message-absence/index.mdx` : traduction de la page française, mêmes champs, libellés anglais relevés à l'écran, et sa propre entrée `videos` (`youtube: A_COMPLETER`, mêmes `titre`). Dans `src/content/docs/en/modules/mail/index.mdx`, faire les mêmes changements qu'en français (vidéo retirée de `videos` si elle y figure, `## What would you like to do?` + `<ModuleActions module="mail" />`). Run : `npm run check` — Expected : tout OK ; `grep -c "message-absence/" dist/public/en/modules/mail/index.html` ≥ 1.

- [ ] **Step 3 : vidéo anglaise**

```bash
cd studio && npm run voix -- generer mail/message-absence --langue en \
  && npm run tournage -- mail/message-absence --langue en --mode film --voix \
  && npm run montage -- mail/message-absence --langue en --voix
```

Produire aussi la version sans voix si Michel la veut pour la chaîne : `npm run montage -- mail/message-absence --langue en` écrase `video.mp4` ; la copier avant sous un autre nom. Relire les images et les sous-titres. **Validation de Michel** (page EN, captures EN, vidéo EN).

- [ ] **Step 4 : commit**

```bash
git add src/content/docs/en/modules/mail/ studio/scenarios/mail/message-absence.yml
git commit -m "Mail : version anglaise de « Activer un message d'absence »

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15 : publication et documentation

**Files :**
- Modify : `src/content/docs/{fr,en}/modules/mail/message-absence/index.mdx` (identifiants YouTube), `docs/DECISIONS.md`, `CONTRIBUTING.md`, `README.md`, `studio/README.md`

- [ ] **Step 1 : téléversement (Michel)**

Michel téléverse sur @twakeworkplace : `out/mail/message-absence/fr/video.mp4` avec `sous-titres.vtt` (français) et `miniature.png` ; idem pour `en/` (sous-titres anglais). Il transmet les deux identifiants de vidéo.

- [ ] **Step 2 : reporter les identifiants**

Remplacer `youtube: A_COMPLETER` par l'identifiant FR dans la page FR et par l'identifiant EN dans la page EN. Run : `npm run check` — Expected : OK ; `grep -c "youtube-nocookie" dist/public/fr/modules/mail/message-absence/index.html` → 0 (façade : aucune iframe avant le clic) et le lecteur `kb-video-player` présent.

- [ ] **Step 3 : documentation**

- `docs/DECISIONS.md`, nouvelles lignes : chaîne `studio/` séparée (raison : site et CI légers) ; page action sans `module`, module déduit du dossier ; mail-ng et non le client Flutter ; deux passages captures/film ; masques par calque flou ; voix produite avant le tournage pour caler les durées.
- `CONTRIBUTING.md`, nouvelle section « Créer une page action » : copier le dossier `fr/modules/mail/message-absence/`, gabarit `<Steps>`, captures à côté de la page, profondeur des `import` (six `../`), et renvoi vers `studio/README.md` pour produire captures et vidéos.
- `README.md` : `studio/` dans l'arborescence ; `check:images` dans le tableau des commandes ; `npm test`.
- `studio/README.md` : prérequis (Xvfb, x11vnc, ffmpeg), dossier des secrets et droits, commandes `login`, `explorer`, `tournage`, `voix`, `montage`, codes de sortie (2 = remise en état échouée : vérifier le compte à la main), écrire un scénario (format de la tâche 4), relecture avant publication.

- [ ] **Step 4 : déploiement des aperçus**

Run : `scripts/deploy-preview.sh && scripts/deploy-preview.sh interne` — Expected : les deux conteneurs sains ; `https://twake-academy.maudet.cloud/fr/modules/mail/message-absence/` répond 200.

- [ ] **Step 5 : commit**

```bash
git add src/content/docs/fr/modules/mail/message-absence/index.mdx src/content/docs/en/modules/mail/message-absence/index.mdx docs/DECISIONS.md CONTRIBUTING.md README.md studio/README.md
git commit -m "Pilote Mail publié : vidéos FR et EN, documentation de la chaîne de production

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6 : mémoire**

Mettre à jour la mémoire du projet (fichier `twake-app-urls.md` ou nouveau fichier `studio-chain.md`) : où sont les secrets du studio, comment relancer une session (`npm run login`), et ce qu'il faut savoir des écrans de Twake Mail relevés (chemin vers le message d'absence).
