# Connexion à deux voies et passage d'un espace à l'autre — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** « Se connecter » sur le site public mène à une page de connexion à deux voies (collaborateur LINAGORA par SSO, client par identifiant et mot de passe) ; nginx aiguille vers la version interne, la page de choix des espaces ou l'espace du client ; le tout en production sur le domaine interne.

**Architecture:** l'image interne embarque la version interne (racine) et les espaces clients (`/<id>/`). nginx décide d'après les en-têtes d'oauth2-proxy : `X-Forwarded-Email` `@linagora.com` = collaborateur ; `X-Forwarded-User` d'un compte client = client, via une table secrète. oauth2-proxy affiche une page de connexion personnalisée (bouton OIDC + formulaire htpasswd). Les comptes sont créés depuis les fichiers locaux d'invités, chiffrés en bcrypt et rangés dans OpenBao, puis livrés au cluster par une `ExternalSecret`.

**Tech Stack:** Astro 7 / Starlight, nginx-unprivileged 1.30.6, oauth2-proxy v7.15.6 (htpasswd, custom templates), External Secrets + OpenBao, Kubernetes (kustomize), Node ≥ 22.23.4 (`node --test`), Docker (`httpd:2.4-alpine` pour `htpasswd -B`).

**Spec:** `docs/superpowers/specs/2026-11-21-connexion-espaces-design.md` (et, pour le contexte, `docs/superpowers/specs/2026-11-21-espaces-clients-design.md`).

## Global Constraints

- Aucune adresse, aucun nom de personne invitée, aucun mot de passe ni aucune empreinte dans un fichier versionné, une image, un commit ou une sortie de terminal ; seulement dans `clients/<id>/invites.local.yml`, `clients/<id>/mots-de-passe.local.txt` (ignorés par Git et Docker), OpenBao et le secret Kubernetes.
- La version interne ne contient aucun nom de client (le test de fuite le vérifie) ; la liste des espaces est servie à part (`/_espaces/`).
- Un compte client ne peut jamais être pris pour un collaborateur : collaborateur = adresse transmise par oauth2-proxy qui se termine par `@<STAFF_EMAIL_DOMAIN>` (défaut `linagora.com`) ou groupe collaborateurs ; un identifiant client ne peut pas se terminer par ce domaine.
- La version interne (racine et tous ses chemins) n'est servie qu'aux collaborateurs ; un compte client est redirigé vers son espace ; toute autre personne reçoit 403.
- Le site public ne change pas, sauf le bouton « Se connecter ».
- `npm run check` passe à la fin de chaque tâche.
- Messages et commits en français ; commits terminés par la ligne Co-Authored-By du modèle qui les écrit.
- Docker demande `sudo` sur le VPS : commandes Docker écrites `sudo docker …` en toutes lettres ; scripts : variable `KB_DOCKER` (défaut `docker`), lancés avec `KB_DOCKER='sudo docker'` ; pas d'expansion `${…}` dans les commandes (le garde-fou du worktree les refuse).
- Aucune dépendance npm nouvelle ; aucun CDN.

## Review Focus

- Un compte client dont l'identifiant imite une adresse collaborateur (`x@linagora.com`) : refusé à la création du compte, et, même présent dans le fichier, jamais collaborateur côté nginx (adresse de session vide). Tests : tâches 1 et 2.
- Une personne sans compte ni adresse collaborateur (session sans identité reconnue) : 403 sur la racine, `/_espaces/` et chaque espace. Test : tâche 3 (contrôle d'accès, persona « inconnu »).
- La table des comptes absente (image publique, démonstration sans fichier) : nginx démarre et aucun compte n'est reconnu. Test : tâche 3 (`nginx -t` dans l'image ; la table est un `include` à motif).
- Un compte retiré du fichier d'invités : il disparaît du htpasswd et de la table au prochain `comptes`. Test : tâche 1 (`planifier`).
- Un identifiant tapé en majuscules : la page de connexion le met en minuscules avant l'envoi (les comptes sont en minuscules). Test : tâche 5 (oauth2-proxy local).

## Structure des fichiers

| Fichier | Rôle |
|---|---|
| `scripts/lib/comptes.mjs` (nouveau) | comptes depuis les invités, plan de création, htpasswd, table nginx, mots de passe |
| `scripts/comptes-clients.mjs` (nouveau) | création des comptes : bcrypt (conteneur httpd), OpenBao, fichiers locaux de mots de passe ; mode `--essai` |
| `scripts/lib/nginx-clients.mjs` (réécrit) | règles nginx du site connecté, garde interne, pages de choix FR/EN, refus |
| `scripts/build-clients.mjs`, `scripts/lib/personas.mjs`, `scripts/simulateur-sso.mjs` | configuration générée, personnes de la démonstration (adresse ou identifiant) |
| `deploy/nginx/default.conf`, `deploy/Dockerfile` | inclusion des règles ; image interne avec espaces |
| `deploy/docker-compose.clients-demo.yml`, `scripts/check-acces-clients.mjs` | démonstration et contrôle sur l'image interne |
| `src/overrides/Header.astro`, `src/components/MobileMenu.astro`, `src/components/UserAvatar.astro`, `src/lib/navigation.ts`, `src/config/site.ts`, `src/env.d.ts`, `astro.config.mjs`, i18n | « Se connecter », « Changer d'espace » |
| `deploy/k8s/oauth2-proxy/sign_in.html` (nouveau), `deploy/k8s/{interne,secrets,kustomization}.yaml`, `scripts/deploy-k8s.sh` | page de connexion, comptes dans le cluster, sous-commande `comptes` |

---

### Task 1: Comptes clients

**Files:**
- Create: `scripts/lib/comptes.mjs`, `scripts/lib/comptes.test.mjs`, `scripts/comptes-clients.mjs`
- Modify: `.gitignore`, `.dockerignore`

**Interfaces:**
- Consumes: `loadClients()` (`src/config/clients.mjs`), `readInvites(id)` (`scripts/lib/content.mjs`).
- Produces: `comptesDepuisInvites(clients, invitesOf, staffEmailDomain): { client, identifiant, nom }[]` ; `lireHtpasswd(texte): Map<identifiant, empreinte>` ; `planifier(comptes, existants, reinitialiser?: string[] /* id de client */): { aCreer, aGarder, retires }` ; `htpasswd(empreintes: Map): string` ; `tableNginx(comptes): string` ; `nouveauMotDePasse(): string`. CLI `node scripts/comptes-clients.mjs [--essai] [--reinitialiser <id-client>…]`.

- [ ] **Step 1: Écrire le test**

`scripts/lib/comptes.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comptesDepuisInvites, htpasswd, lireHtpasswd, nouveauMotDePasse, planifier, tableNginx } from './comptes.mjs';

const clients = [{ id: 'alpha' }, { id: 'beta' }];
const invites = {
	alpha: [{ nom: 'Prénom Un', email: 'Un@Alpha.example' }],
	beta: [{ nom: 'Prénom Deux', email: 'deux@beta.example' }],
};
const of = (id) => invites[id] ?? [];

test('comptesDepuisInvites : identifiant = adresse en minuscules', () => {
	assert.deepEqual(comptesDepuisInvites(clients, of, 'linagora.com'), [
		{ client: 'alpha', identifiant: 'un@alpha.example', nom: 'Prénom Un' },
		{ client: 'beta', identifiant: 'deux@beta.example', nom: 'Prénom Deux' },
	]);
});

test('comptesDepuisInvites refuse une adresse invalide, collaborateur ou en double', () => {
	const essai = (liste) => () => comptesDepuisInvites([{ id: 'alpha' }], () => liste, 'linagora.com');
	assert.throws(essai([{ nom: 'A', email: 'pas une adresse' }]), /adresse invalide pour A/);
	assert.throws(essai([{ nom: 'B', email: 'b@LINAGORA.com' }]), /domaine collaborateurs/);
	assert.throws(
		() => comptesDepuisInvites(clients, (id) => [{ nom: `P${id}`, email: 'meme@x.example' }], 'linagora.com'),
		/figure déjà chez alpha/
	);
});

test('les messages ne contiennent jamais d’adresse', () => {
	try {
		comptesDepuisInvites([{ id: 'alpha' }], () => [{ nom: 'B', email: 'b@linagora.com' }], 'linagora.com');
	} catch (error) {
		assert.ok(!error.message.includes('b@linagora.com'));
	}
});

test('lireHtpasswd ignore commentaires et lignes vides', () => {
	const map = lireHtpasswd('# commentaire\n\nun@alpha.example:$2y$10$abc\ndeux@beta.example:$2y$10$def\n');
	assert.deepEqual([...map.entries()], [
		['un@alpha.example', '$2y$10$abc'],
		['deux@beta.example', '$2y$10$def'],
	]);
});

test('planifier : nouveaux, gardés, retirés, réinitialisés par client', () => {
	const comptes = comptesDepuisInvites(clients, of, 'linagora.com');
	const existants = new Map([['deux@beta.example', 'h2'], ['parti@alpha.example', 'h3']]);
	const plan = planifier(comptes, existants);
	assert.deepEqual(plan.aCreer.map((c) => c.identifiant), ['un@alpha.example']);
	assert.deepEqual(plan.aGarder.map((c) => c.identifiant), ['deux@beta.example']);
	assert.deepEqual(plan.retires, ['parti@alpha.example']);
	assert.deepEqual(planifier(comptes, existants, ['beta']).aCreer.map((c) => c.identifiant), ['un@alpha.example', 'deux@beta.example']);
});

test('htpasswd et tableNginx : triés, une ligne par compte', () => {
	assert.equal(htpasswd(new Map([['b@x.example', 'h2'], ['a@x.example', 'h1']])), 'a@x.example:h1\nb@x.example:h2\n');
	assert.equal(
		tableNginx([{ client: 'beta', identifiant: 'b@x.example' }, { client: 'alpha', identifiant: 'a@x.example' }]),
		'"a@x.example" alpha;\n"b@x.example" beta;\n'
	);
});

test('nouveauMotDePasse : 20 caractères, différents à chaque appel', () => {
	const a = nouveauMotDePasse();
	assert.match(a, /^[A-Za-z0-9_-]{20}$/);
	assert.notEqual(a, nouveauMotDePasse());
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test scripts/lib/comptes.test.mjs`
Expected: FAIL, module introuvable.

- [ ] **Step 3: Écrire `scripts/lib/comptes.mjs`**

```js
// Comptes clients : accès par identifiant et mot de passe (fichier htpasswd d'oauth2-proxy)
// — docs/superpowers/specs/2026-11-21-connexion-espaces-design.md § Comptes clients.
// Les messages nomment la personne, jamais son adresse.
import { randomBytes } from 'node:crypto';

const IDENTIFIANT = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

/** Comptes des personnes invitées : l'identifiant est l'adresse e-mail en minuscules. */
export function comptesDepuisInvites(clients, invitesOf, staffEmailDomain) {
	const comptes = [];
	const vus = new Map();
	const domaine = `@${staffEmailDomain.toLowerCase()}`;
	for (const client of clients) {
		for (const personne of invitesOf(client.id)) {
			const identifiant = String(personne.email ?? '').trim().toLowerCase();
			const ou = `clients/${client.id}/invites.local.yml`;
			if (!IDENTIFIANT.test(identifiant)) throw new Error(`${ou} : adresse invalide pour ${personne.nom}.`);
			if (identifiant.endsWith(domaine)) {
				throw new Error(`${ou} : ${personne.nom} a une adresse du domaine collaborateurs ; un collaborateur se connecte par le SSO.`);
			}
			if (vus.has(identifiant)) throw new Error(`${ou} : ${personne.nom} figure déjà chez ${vus.get(identifiant)} ; un compte n'ouvre qu'un espace.`);
			vus.set(identifiant, client.id);
			comptes.push({ client: client.id, identifiant, nom: personne.nom });
		}
	}
	return comptes;
}

/** Fichier htpasswd → identifiant → empreinte. */
export function lireHtpasswd(texte = '') {
	const map = new Map();
	for (const ligne of texte.split('\n')) {
		const propre = ligne.trim();
		if (!propre || propre.startsWith('#')) continue;
		const i = propre.indexOf(':');
		if (i > 0) map.set(propre.slice(0, i), propre.slice(i + 1));
	}
	return map;
}

/** Comptes à créer (nouveaux, ou d'un client à réinitialiser), à garder, et identifiants retirés. */
export function planifier(comptes, existants, reinitialiser = []) {
	const reset = (compte) => reinitialiser.includes(compte.client);
	return {
		aCreer: comptes.filter((compte) => !existants.has(compte.identifiant) || reset(compte)),
		aGarder: comptes.filter((compte) => existants.has(compte.identifiant) && !reset(compte)),
		retires: [...existants.keys()].filter((identifiant) => !comptes.some((compte) => compte.identifiant === identifiant)),
	};
}

/** Contenu du fichier htpasswd, trié. */
export function htpasswd(empreintes) {
	return [...empreintes.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, h]) => `${id}:${h}\n`).join('');
}

/** Lignes de la table nginx (`map $http_x_forwarded_user $kb_compte`), triées. */
export function tableNginx(comptes) {
	return [...comptes]
		.sort((a, b) => (a.identifiant < b.identifiant ? -1 : 1))
		.map((compte) => `"${compte.identifiant}" ${compte.client};\n`)
		.join('');
}

/** Mot de passe aléatoire de 20 caractères (base64url). */
export function nouveauMotDePasse() {
	return randomBytes(15).toString('base64url');
}
```

- [ ] **Step 4: Vérifier que le test passe**

Run: `node --test scripts/lib/comptes.test.mjs`
Expected: PASS.

- [ ] **Step 5: Écrire `scripts/comptes-clients.mjs`**

```js
#!/usr/bin/env node
// Comptes clients : crée les comptes des personnes invitées (clients/<id>/invites.local.yml), chiffre leurs mots
// de passe en bcrypt (htpasswd du conteneur httpd) et les range dans OpenBao (twake-academy/comptes-clients :
// htpasswd pour oauth2-proxy, nginx-comptes pour nginx). Spécification : docs/superpowers/specs/2026-11-21-connexion-espaces-design.md.
//
// Mots de passe en clair : clients/<id>/mots-de-passe.local.txt (ignoré par Git et Docker), jamais affichés.
//
// Usage : node scripts/comptes-clients.mjs [--reinitialiser <id-client>…]
//           (KB_BAO_TOKEN, KB_BAO_ADDR, KB_BAO_NAMESPACE fournis par scripts/deploy-k8s.sh comptes)
//         node scripts/comptes-clients.mjs --essai   (sans OpenBao : dist/clients-config/comptes-essai/)
//         KB_DOCKER='sudo docker' pour le chiffrement bcrypt si Docker demande sudo.
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadClients } from '../src/config/clients.mjs';
import { readInvites } from './lib/content.mjs';
import { comptesDepuisInvites, htpasswd, lireHtpasswd, nouveauMotDePasse, planifier, tableNginx } from './lib/comptes.mjs';

const args = process.argv.slice(2);
const essai = args.includes('--essai');
const reinitialiser = args.flatMap((arg, i) => (args[i - 1] === '--reinitialiser' ? [arg] : []));
const staffEmailDomain = process.env.STAFF_EMAIL_DOMAIN || 'linagora.com';
const DOCKER = (process.env.KB_DOCKER ?? 'docker').split(' ');
const CHEMIN = 'twake-academy/comptes-clients';
const ESSAI = 'dist/clients-config/comptes-essai';

const clients = loadClients();
const comptes = comptesDepuisInvites(clients, readInvites, staffEmailDomain);
const existants = essai ? new Map() : lireHtpasswd((await lireBao())?.htpasswd ?? '');
const plan = planifier(comptes, existants, reinitialiser);

const empreintes = new Map(plan.aGarder.map((compte) => [compte.identifiant, existants.get(compte.identifiant)]));
if (essai) mkdirSync(ESSAI, { recursive: true });
for (const compte of plan.aCreer) {
	const motDePasse = nouveauMotDePasse();
	empreintes.set(compte.identifiant, bcrypt(compte.identifiant, motDePasse));
	const fichier = essai ? join(ESSAI, 'mots-de-passe.txt') : join('clients', compte.client, 'mots-de-passe.local.txt');
	appendFileSync(fichier, `${compte.nom}\t${compte.identifiant}\t${motDePasse}\n`, { mode: 0o600 });
}

const contenu = { htpasswd: htpasswd(empreintes), 'nginx-comptes': tableNginx(comptes) };
if (essai) {
	writeFileSync(join(ESSAI, 'htpasswd'), contenu.htpasswd);
	writeFileSync(join(ESSAI, 'comptes.conf'), contenu['nginx-comptes']);
} else {
	await ecrireBao(contenu);
}
console.log(
	`Comptes clients : ${plan.aCreer.length} créé(s) ou réinitialisé(s), ${plan.aGarder.length} gardé(s), ${plan.retires.length} retiré(s)` +
		(plan.aCreer.length ? ` ; mots de passe dans ${essai ? ESSAI : 'clients/<id>/mots-de-passe.local.txt'}.` : '.')
);

/** Empreinte bcrypt (coût 10) par `htpasswd -niBC 10`, mot de passe sur l'entrée standard. */
function bcrypt(identifiant, motDePasse) {
	const r = spawnSync(DOCKER[0], [...DOCKER.slice(1), 'run', '--rm', '-i', 'httpd:2.4-alpine', 'htpasswd', '-niBC', '10', identifiant], {
		input: `${motDePasse}\n`,
		encoding: 'utf8',
	});
	const ligne = (r.stdout ?? '').trim();
	if (r.status !== 0 || !ligne.startsWith(`${identifiant}:$2`)) {
		console.error('comptes-clients : chiffrement bcrypt impossible (Docker et l’image httpd:2.4-alpine sont nécessaires).');
		process.exit(1);
	}
	return ligne.slice(identifiant.length + 1);
}

async function bao(method, body) {
	const { KB_BAO_TOKEN: token, KB_BAO_ADDR: addr, KB_BAO_NAMESPACE: ns } = process.env;
	if (!token || !addr || !ns) {
		console.error('comptes-clients : KB_BAO_TOKEN, KB_BAO_ADDR et KB_BAO_NAMESPACE manquants (lancez scripts/deploy-k8s.sh comptes).');
		process.exit(1);
	}
	return fetch(`${addr}/v1/secret/data/${CHEMIN}`, {
		method,
		headers: { 'X-Vault-Token': token, 'X-Vault-Namespace': ns, 'Content-Type': 'application/json' },
		body: body ? JSON.stringify(body) : undefined,
	});
}

async function lireBao() {
	const reponse = await bao('GET');
	if (reponse.status === 404) return undefined;
	if (!reponse.ok) throw new Error(`OpenBao : lecture de ${CHEMIN} impossible (${reponse.status}).`);
	return (await reponse.json()).data.data;
}

async function ecrireBao(donnees) {
	const reponse = await bao('POST', { data: donnees });
	if (!reponse.ok) throw new Error(`OpenBao : écriture de ${CHEMIN} impossible (${reponse.status}).`);
}
```

- [ ] **Step 6: Ignorer les fichiers de mots de passe**

`.gitignore`, à la suite de la ligne `clients/*/invites.local.yml` : `clients/*/mots-de-passe.local.txt`. `.dockerignore`, même ajout.

Run: `touch clients/docaposte/mots-de-passe.local.txt && git check-ignore -v clients/docaposte/mots-de-passe.local.txt && rm clients/docaposte/mots-de-passe.local.txt`
Expected: la règle `.gitignore` est citée.

- [ ] **Step 7: Essai local (sans OpenBao)**

Run: `KB_DOCKER='sudo docker' node scripts/comptes-clients.mjs --essai && wc -l dist/clients-config/comptes-essai/htpasswd dist/clients-config/comptes-essai/comptes.conf && grep -c '^[^:]*:\$2y\$10\$' dist/clients-config/comptes-essai/htpasswd`
Expected: « Comptes clients : 5 créé(s)… » (une ligne par personne invitée des fichiers locaux) ; htpasswd et table de 5 lignes ; 5 empreintes bcrypt. Ne jamais afficher le contenu des fichiers produits (adresses, mots de passe).

- [ ] **Step 8: Commit**

```bash
git add scripts/lib/comptes.mjs scripts/lib/comptes.test.mjs scripts/comptes-clients.mjs .gitignore .dockerignore
git commit -m "Comptes clients : création depuis les invités, bcrypt, OpenBao, mots de passe en fichier local (mode essai)"
```
(+ ligne Co-Authored-By.)

---

### Task 2: Règles nginx du site connecté et personnes de la démonstration

**Files:**
- Modify: `scripts/lib/nginx-clients.mjs` (réécrit), `scripts/lib/nginx-clients.test.mjs` (réécrit), `scripts/build-clients.mjs`, `scripts/lib/personas.mjs`, `scripts/simulateur-sso.mjs`, `scripts/simulateur-sso.test.mjs`, `src/config/clients.mjs`, `src/config/clients.test.mjs`
- Delete: `deploy/nginx/clients.conf`

**Interfaces:**
- Produces: `groupPattern(group)`, `staffEmailPattern(domain)`, `accessMaps(clients, { staffGroup, staffEmailDomain })`, `spaceLocations(clients)`, `interneGuard()`, `spacesPage(clients, locale)`, `refusalPage(publicSiteUrl)`, constante `COMPTES_DIR = '/etc/nginx/comptes'`. Variables nginx : `$kb_staff`, `$kb_compte`, `$kb_client_<id_>`, `$kb_espace`, `$kb_aiguillage` (`""` collaborateur, `/<id>/fr/` client, `refus`). `personas(clients, { staffGroup, staffEmailDomain }, invitesOf?)` → `{ cle, nom, organisation, utilisateur, email, groupes, client? }` ; `comptesDemo(personas): string`. Fichiers générés : `dist/clients-config/conf.d/acces-maps.conf`, `dist/clients-config/snippets/{espaces-interne,garde-interne}.conf`, `dist/clients-config/comptes/comptes.conf` (démonstration), `dist/clients-config/personas.json`, `dist/clients/_espaces/index.html`, `dist/clients/_espaces/en/index.html`, `dist/clients/_refus/index.html`.

- [ ] **Step 1: Réécrire le test du générateur**

`scripts/lib/nginx-clients.test.mjs` :

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accessMaps, groupPattern, interneGuard, refusalPage, spaceLocations, spacesPage, staffEmailPattern } from './nginx-clients.mjs';

/** Traduit une expression nginx (« "~…" » ou « "~*…" ») en RegExp JavaScript. */
const asRegExp = (pattern) => {
	const insensitive = pattern.startsWith('"~*');
	return new RegExp(pattern.replace(/^"~\*?/, '').replace(/"$/, ''), insensitive ? 'i' : '');
};

const clients = [
	{ id: 'mauritius-telecom', nom: { fr: 'Mauritius Telecom' }, groupe: 'mauritius-telecom', modules: ['mail', 'chat', 'ia'] },
	{ id: 'docaposte', nom: { fr: 'Docaposte' }, groupe: 'docaposte', modules: ['mail'] },
];
const conf = accessMaps(clients, { staffGroup: 'linagora', staffEmailDomain: 'linagora.com' });

test('groupPattern : élément entier, séparateur « , » ou « ,»', () => {
	const g = asRegExp(groupPattern('docaposte'));
	assert.ok(g.test('docaposte') && g.test('linagora, docaposte') && g.test('linagora,docaposte'));
	assert.ok(!g.test(' docaposte') && !g.test('docaposte-rh') && !g.test('pre-docaposte'));
});

test('staffEmailPattern : adresse du domaine, sans tenir compte de la casse, ancrée', () => {
	const s = asRegExp(staffEmailPattern('linagora.com'));
	assert.ok(s.test('michel@linagora.com') && s.test('Michel@LINAGORA.com'));
	assert.ok(!s.test('x@linagora.com.evil.example') && !s.test('x@linagoraxcom') && !s.test('linagora.com') && !s.test(''));
});

test('accessMaps : collaborateur par adresse ou par groupe, compte par table secrète', () => {
	assert.match(conf, /map \$http_x_forwarded_email \$kb_staff_adresse \{/);
	assert.match(conf, /map "\$kb_staff_adresse\$kb_staff_groupe" \$kb_staff \{\n {4}default 1;\n {4}00 0;/);
	assert.match(conf, /map \$http_x_forwarded_user \$kb_compte \{\n {4}default "";\n {4}include \/etc\/nginx\/comptes\/\*\.conf;/);
});

test('accessMaps : accès à un espace = collaborateur, compte du client ou groupe du client', () => {
	assert.match(
		conf,
		/map "\$kb_staff:\$kb_compte:\$kb_groupe_docaposte" \$kb_client_docaposte \{\n {4}default 0;\n {4}"~\^1:" 1;\n {4}"~\^0:docaposte:" 1;\n {4}"~:1\$" 1;/
	);
	assert.match(conf, /\$kb_client_mauritius_telecom/);
});

test('accessMaps : aiguillage (collaborateur, espace du compte, refus) dans un ordre stable', () => {
	assert.match(conf, /map "\$kb_staff\|\$kb_espace" \$kb_aiguillage \{\n {4}default refus;/);
	const espaces = conf.slice(conf.indexOf('$kb_espace_groupe'));
	assert.ok(espaces.indexOf('docaposte;') < espaces.indexOf('mauritius-telecom;'));
});

test('spaceLocations : pas de location = /, refus interne, un emplacement par client', () => {
	const loc = spaceLocations(clients);
	assert.ok(!loc.includes('location = / {'));
	assert.match(loc, /location = \/_refus\/index\.html \{\n {4}internal;/);
	assert.match(loc, /location \/_espaces\/ \{\n {4}if \(\$kb_aiguillage = refus\) \{ return 403; \}\n {4}if \(\$kb_aiguillage\) \{ return 302 \$kb_aiguillage; \}/);
	assert.match(loc, /location \/docaposte\/ \{\n {4}if \(\$kb_client_docaposte = 0\) \{ return 403; \}/);
	assert.match(loc, /error_page 404 \/docaposte\/404\.html;/);
	assert.equal((loc.match(/Cache-Control "private, no-cache"/g) ?? []).length, 3);
});

test('interneGuard : collaborateurs seulement, client vers son espace', () => {
	assert.match(interneGuard(), /if \(\$kb_aiguillage = refus\) \{ return 403; \}\nif \(\$kb_aiguillage\) \{ return 302 \$kb_aiguillage; \}\nerror_page 403 \/_refus\/index\.html;/);
});

test('spacesPage FR et EN : version interne puis clients par identifiant ; refus sans nom', () => {
	const fr = spacesPage(clients, 'fr');
	assert.ok(fr.indexOf('href="/fr/"') < fr.indexOf('href="/docaposte/fr/"'));
	assert.ok(fr.indexOf('href="/docaposte/fr/"') < fr.indexOf('href="/mauritius-telecom/fr/"'));
	assert.match(fr, /Version interne LINAGORA/);
	assert.match(spacesPage(clients, 'en'), /href="\/mauritius-telecom\/en\/"/);
	const refus = refusalPage('https://academy.example');
	assert.ok(!refus.includes('Docaposte') && !refus.includes('Mauritius'));
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `node --test scripts/lib/nginx-clients.test.mjs`
Expected: FAIL (exports manquants).

- [ ] **Step 3: Réécrire `scripts/lib/nginx-clients.mjs`**

```js
// Configuration nginx du site connecté (version interne à la racine, espaces clients sous /<id>/), générée
// depuis les client.yml — docs/superpowers/specs/2026-11-21-connexion-espaces-design.md.
//
// Identités transmises par oauth2-proxy (nginx n'est joignable que par lui ; il retire les en-têtes X-Forwarded-*
// venus du navigateur) :
//   collaborateur (SSO)        : X-Forwarded-Email se termine par @<domaine collaborateurs>, ou groupe collaborateurs ;
//   compte client (htpasswd)   : X-Forwarded-User = identifiant, sans adresse ; son client d'après la table secrète
//                                /etc/nginx/comptes/*.conf (lignes « "identifiant" id-client; ») ;
//   groupe d'un client         : X-Forwarded-Groups (une ligne par groupe, jointes par nginx avec « , »), pour plus tard.

const HEADER = '# Généré par scripts/build-clients.mjs à partir des client.yml : ne pas modifier.';
export const COMPTES_DIR = '/etc/nginx/comptes';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const variable = (id) => id.replaceAll('-', '_');
const byId = (clients) => [...clients].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Expression nginx (map) qui reconnaît `group` comme élément entier de la liste (séparateur « , » ou « ,»). */
export function groupPattern(group) {
	return `"~(^|, ?)${escapeRegex(group)}(,|$)"`;
}

/** Expression nginx (map) qui reconnaît une adresse du domaine collaborateurs, sans tenir compte de la casse. */
export function staffEmailPattern(domain) {
	return `"~*@${escapeRegex(domain)}$"`;
}

/** Niveau http : collaborateur, compte, accès par client, espace d'arrivée, aiguillage. */
export function accessMaps(clients, { staffGroup, staffEmailDomain }) {
	const lines = [
		HEADER,
		'map $http_x_forwarded_email $kb_staff_adresse {', '    default 0;', `    ${staffEmailPattern(staffEmailDomain)} 1;`, '}',
		'map $http_x_forwarded_groups $kb_staff_groupe {', '    default 0;', `    ${groupPattern(staffGroup)} 1;`, '}',
		'map "$kb_staff_adresse$kb_staff_groupe" $kb_staff {', '    default 1;', '    00 0;', '}',
		"# Comptes clients (fichier htpasswd d'oauth2-proxy) : table secrète, absente hors production.",
		'map $http_x_forwarded_user $kb_compte {', '    default "";', `    include ${COMPTES_DIR}/*.conf;`, '}',
	];
	for (const client of byId(clients)) {
		const v = variable(client.id);
		lines.push(
			`map $http_x_forwarded_groups $kb_groupe_${v} {`, '    default 0;', `    ${groupPattern(client.groupe)} 1;`, '}',
			`map "$kb_staff:$kb_compte:$kb_groupe_${v}" $kb_client_${v} {`,
			'    default 0;',
			'    "~^1:" 1;',
			`    "~^0:${client.id}:" 1;`,
			'    "~:1$" 1;',
			'}'
		);
	}
	// Espace d'arrivée d'une personne qui n'est pas collaborateur : celui de son compte, sinon celui de son premier
	// groupe client (ordre alphabétique des identifiants, stable d'un build à l'autre).
	lines.push('map $http_x_forwarded_groups $kb_espace_groupe {', '    default "";');
	for (const client of byId(clients)) lines.push(`    ${groupPattern(client.groupe)} ${client.id};`);
	lines.push('}');
	lines.push('map "$kb_compte|$kb_espace_groupe" $kb_espace {', '    default "";', '    "~^(?<c>[a-z0-9-]+)\\|" $c;', '    "~^\\|(?<g>[a-z0-9-]+)$" $g;', '}');
	// Hors des espaces : "" = collaborateur (accès), /<id>/fr/ = espace du client, refus = 403.
	lines.push('map "$kb_staff|$kb_espace" $kb_aiguillage {', '    default refus;', '    "~^1\\|" "";', '    "~^0\\|(?<e>[a-z0-9-]+)$" /$e/fr/;', '}');
	return `${lines.join('\n')}\n`;
}

/** Niveau server : refus, page de choix, un emplacement par client ; la racine reste la version interne. */
export function spaceLocations(clients) {
	const lines = [
		HEADER,
		'location = /_refus/index.html {',
		'    internal;',
		'    include /etc/nginx/snippets/security-headers.conf;',
		'}',
		'location /_espaces/ {',
		'    if ($kb_aiguillage = refus) { return 403; }',
		'    if ($kb_aiguillage) { return 302 $kb_aiguillage; }',
		'    error_page 403 /_refus/index.html;',
		'    include /etc/nginx/snippets/security-headers.conf;',
		'    add_header Cache-Control "private, no-cache" always;',
		'    try_files $uri $uri/index.html =404;',
		'}',
	];
	for (const client of byId(clients)) {
		lines.push(
			`location /${client.id}/ {`,
			`    if ($kb_client_${variable(client.id)} = 0) { return 403; }`,
			'    error_page 403 /_refus/index.html;',
			`    error_page 404 /${client.id}/404.html;`,
			'    include /etc/nginx/snippets/security-headers.conf;',
			'    add_header Cache-Control "private, no-cache" always;',
			'    try_files $uri $uri/ $uri.html =404;',
			'}'
		);
	}
	return `${lines.join('\n')}\n`;
}

/** À inclure dans chaque emplacement de la version interne : collaborateurs seulement ; un compte client part vers son espace. */
export function interneGuard() {
	return `${HEADER}\nif ($kb_aiguillage = refus) { return 403; }\nif ($kb_aiguillage) { return 302 $kb_aiguillage; }\nerror_page 403 /_refus/index.html;\n`;
}

const escape = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

const page = (lang, title, body) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<style>
body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f8f8f9; color: #2b2c30; }
header { background: #0a204a; color: #fff; padding: 20px 16px; }
header p { max-width: 720px; margin: 0 auto; font-weight: 700; font-size: 18px; }
main { max-width: 720px; margin: 40px auto; padding: 0 16px; }
h1 { color: #0a204a; font-size: 32px; margin: 0 0 24px; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
a.carte { display: block; padding: 18px 20px; min-height: 44px; background: #fff; border: 1px solid #e5e6e9; border-radius: 16px; color: #0a204a; text-decoration: none; }
a.carte:hover, a.carte:focus-visible { border-color: #0a204a; outline: 2px solid #0a204a; outline-offset: 2px; }
a.carte strong { display: block; font-size: 18px; }
a.carte span { color: #455269; font-size: 14px; }
</style>
</head>
<body><header><p>Twake Academy</p></header><main>${body}</main></body>
</html>
`;

const TEXTES = {
	fr: { titre: 'Choisir un espace', interne: 'Version interne LINAGORA', interneDetail: 'Tout le contenu, blocs internes compris', modules: (n) => `Espace client · ${n} module${n > 1 ? 's' : ''}` },
	en: { titre: 'Choose a space', interne: 'LINAGORA internal version', interneDetail: 'All content, internal blocks included', modules: (n) => `Customer space · ${n} module${n > 1 ? 's' : ''}` },
};

/** Page de choix des espaces (collaborateurs seulement) : version interne, puis un espace par client. */
export function spacesPage(clients, locale = 'fr') {
	const t = TEXTES[locale] ?? TEXTES.fr;
	const carte = (href, titre, detail) => `<li><a class="carte" href="${href}"><strong>${escape(titre)}</strong><span>${escape(detail)}</span></a></li>`;
	const cartes = [
		carte(`/${locale}/`, t.interne, t.interneDetail),
		...byId(clients).map((client) => carte(`/${client.id}/${locale}/`, client.nom[locale] ?? client.nom.fr, t.modules(client.modules.length))),
	].join('\n');
	return page(locale, `${t.titre} · Twake Academy`, `<h1>${t.titre}</h1>\n<ul>\n${cartes}\n</ul>`);
}

/** Page de refus (403) : aucun nom de client. */
export function refusalPage(publicSiteUrl) {
	const home = escape(new URL('/fr/', publicSiteUrl).href);
	return page(
		'fr',
		'Accès refusé · Twake Academy',
		`<h1>Vous n'avez pas accès à cette page</h1>
<p>Votre compte n'ouvre pas cet espace de Twake Academy.</p>
<p lang="en">Your account does not give access to this page.</p>
<p><a href="${home}">Twake Academy, site public</a></p>`
	);
}
```

- [ ] **Step 4: Vérifier que le test passe**

Run: `node --test scripts/lib/nginx-clients.test.mjs`
Expected: PASS.

- [ ] **Step 5: Personnes de la démonstration**

`scripts/lib/personas.mjs` (réécrit) :

```js
// Personnes proposées par le simulateur de SSO (démonstration, jamais en production) : mêmes identités
// qu'oauth2-proxy — collaborateur par adresse (SSO) ou par groupe, compte client par identifiant sans adresse.
import { readInvites } from './content.mjs';

export function personas(clients, { staffGroup, staffEmailDomain }, invitesOf = readInvites) {
	return [
		...clients.flatMap((client) => [
			{ cle: client.id, nom: `Personne de ${client.nom.fr}`, organisation: client.nom.fr, utilisateur: `demo@${client.id}.example`, email: '', groupes: [], client: client.id },
			...invitesOf(client.id).map((person, index) => ({
				cle: `${client.id}-${index + 1}`,
				nom: person.nom,
				organisation: client.nom.fr,
				utilisateur: person.email.trim().toLowerCase(),
				email: '',
				groupes: [],
				client: client.id,
			})),
		]),
		{ cle: 'linagora', nom: 'Collaborateur LINAGORA', organisation: 'LINAGORA', utilisateur: 'collaborateur', email: `collaborateur@${staffEmailDomain}`, groupes: [] },
		{ cle: 'linagora-equipe', nom: 'Collaborateur LINAGORA (par groupe)', organisation: 'LINAGORA', utilisateur: 'equipe', email: '', groupes: ['equipe', staffGroup] },
		{ cle: 'inconnu', nom: 'Personne inconnue', organisation: 'aucun espace', utilisateur: 'inconnu', email: 'inconnu@example.org', groupes: [] },
	];
}

/** Table des comptes de la démonstration (même format que la table secrète de production). */
export function comptesDemo(liste) {
	return liste.filter((p) => p.client).map((p) => `"${p.utilisateur}" ${p.client};\n`).join('');
}
```

`scripts/simulateur-sso.mjs` : dans `/oauth2/userinfo`, renvoyer `{ email: persona.email, user: persona.utilisateur, preferredUsername: persona.nom, groups: persona.groupes }` ; dans l'envoi vers nginx, remplacer les deux lignes `x-forwarded-email` / `x-forwarded-user` par :

```js
		headers['x-forwarded-user'] = persona.utilisateur;
		if (persona.email) headers['x-forwarded-email'] = persona.email;
```

`scripts/simulateur-sso.test.mjs` : adapter la construction des personnes à `personas(clients, { staffGroup: 'linagora', staffEmailDomain: 'linagora.com' }, () => [{ nom: 'Prénom Nom', email: 'prenom.nom@exemple.example' }])` ; clés attendues `['docaposte', 'docaposte-1', 'linagora', 'linagora-equipe', 'inconnu']` ; le compte invité envoie `x-forwarded-user` = `prenom.nom@exemple.example` et **aucun** `x-forwarded-email` ; le collaborateur envoie `x-forwarded-email` = `collaborateur@linagora.com` ; les en-têtes forgés (`X-Forwarded-Email: pirate@linagora.com`) sont remplacés.

- [ ] **Step 6: Configuration générée par `scripts/build-clients.mjs`**

Remplacer le bloc « Configuration nginx et pages communes » (après la boucle des builds) par :

```js
// Configuration nginx du site connecté et pages communes (toujours pour tous les clients).
const CONFIG = 'dist/clients-config';
const staffGroup = process.env.CLIENTS_STAFF_GROUP || 'linagora';
const staffEmailDomain = process.env.STAFF_EMAIL_DOMAIN || 'linagora.com';
if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(staffGroup)) {
	console.error('CLIENTS_STAFF_GROUP invalide : lettres, chiffres et . _ : @ - seulement (ni espace, ni virgule, ni guillemet).');
	process.exit(1);
}
if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(staffEmailDomain)) {
	console.error('STAFF_EMAIL_DOMAIN invalide : un nom de domaine (lettres, chiffres, points, tirets).');
	process.exit(1);
}
const publicSiteUrl = process.env.PUBLIC_SITE_URL || 'https://academy.twake.example';
for (const dir of ['conf.d', 'snippets', 'comptes']) mkdirSync(join(CONFIG, dir), { recursive: true });
writeFileSync(join(CONFIG, 'conf.d', 'acces-maps.conf'), accessMaps(clients, { staffGroup, staffEmailDomain }));
writeFileSync(join(CONFIG, 'snippets', 'espaces-interne.conf'), spaceLocations(clients));
writeFileSync(join(CONFIG, 'snippets', 'garde-interne.conf'), interneGuard());
mkdirSync('dist/clients/_espaces/en', { recursive: true });
writeFileSync('dist/clients/_espaces/index.html', spacesPage(clients, 'fr'));
writeFileSync('dist/clients/_espaces/en/index.html', spacesPage(clients, 'en'));
mkdirSync('dist/clients/_refus', { recursive: true });
writeFileSync('dist/clients/_refus/index.html', refusalPage(publicSiteUrl));
// Démonstration (simulateur) : personnes et table des comptes ; contiennent les adresses des invités : dist/ n'est pas versionné.
const liste = personas(clients, { staffGroup, staffEmailDomain });
writeFileSync(join(CONFIG, 'personas.json'), `${JSON.stringify(liste, null, 2)}\n`);
writeFileSync(join(CONFIG, 'comptes', 'comptes.conf'), comptesDemo(liste));
console.log(`\nConfiguration nginx du site connecté : ${CONFIG}/`);
```

et adapter les imports (`accessMaps, interneGuard, refusalPage, spaceLocations, spacesPage` depuis `./lib/nginx-clients.mjs` ; `comptesDemo, personas` depuis `./lib/personas.mjs` ; plus besoin de `copyFileSync`). Supprimer `deploy/nginx/clients.conf` (`git rm`).

- [ ] **Step 7: Identifiant réservé `pagefind`**

`src/config/clients.mjs` : `const RESERVED_IDS = new Set([...Object.keys(LOCALES), 'oauth2', 'pagefind']);` et le message « ni une langue ni « oauth2 » » devient « ni une langue, ni « oauth2 », ni « pagefind » ». `src/config/clients.test.mjs` : ajouter `'pagefind'` à la liste des identifiants refusés.

- [ ] **Step 8: Vérifier**

Run: `npm test && npm run build:clients && ls dist/clients-config/conf.d dist/clients-config/snippets dist/clients-config/comptes dist/clients/_espaces/en && npm run build:public && node scripts/check-leaks.mjs dist/public public`
Expected: tests verts ; `acces-maps.conf`, `espaces-interne.conf`, `garde-interne.conf`, `comptes.conf`, `index.html` présents ; fuite OK. (`npm run check` complet à la tâche 3, après l'inclusion dans `default.conf`.)

- [ ] **Step 9: Commit**

```bash
git add scripts/lib/nginx-clients.mjs scripts/lib/nginx-clients.test.mjs scripts/build-clients.mjs scripts/lib/personas.mjs scripts/simulateur-sso.mjs scripts/simulateur-sso.test.mjs src/config/clients.mjs src/config/clients.test.mjs
git rm deploy/nginx/clients.conf
git commit -m "Site connecté : collaborateur par adresse, comptes clients par table secrète, garde de la version interne, page de choix FR/EN"
```

---

### Task 3: Image interne avec espaces, démonstration et contrôle d'accès

**Files:**
- Modify: `deploy/nginx/default.conf`, `deploy/Dockerfile`, `scripts/check-links.mjs`, `deploy/docker-compose.clients-demo.yml`, `scripts/check-acces-clients.mjs`, `package.json` (si besoin)

**Interfaces:**
- Consumes: fichiers générés de la tâche 2 ; personas (`linagora`, `linagora-equipe`, `docaposte`, `mauritius-telecom`, `inconnu`).
- Produces: image interne servant la version interne et les espaces ; `npm run check:acces-clients` qui construit l'image `twake-academy-interne:demo` et teste la topologie de production.

- [ ] **Step 1: `deploy/nginx/default.conf`**

Après la ligne `include /etc/nginx/snippets/access.conf;`, ajouter :

```nginx
    # Site connecté (image interne seulement) : espaces clients, page de choix, refus — générés par
    # scripts/build-clients.mjs. Absents de l'image publique : l'inclusion à motif ne trouve alors rien.
    include /etc/nginx/snippets/espaces-interne*.conf;
```

Dans chacun des quatre emplacements (`location = /`, `location /_astro/`, `location /pagefind/`, `location /`), ajouter en première ligne :

```nginx
        include /etc/nginx/snippets/garde-interne*.conf;
```

- [ ] **Step 2: `deploy/Dockerfile`**

Remplacer la branche `interne)` du premier `RUN case` par :

```sh
      interne) npm run build:interne && node scripts/check-leaks.mjs dist/interne interne \
        && CLIENTS_SITE_URL="$INTERNAL_SITE_URL" npm run build:clients \
        && node scripts/check-leaks.mjs --clients && node scripts/check-links.mjs --clients ;; \
```

Remplacer le second `RUN` (configuration nginx) par :

```sh
# Configuration nginx propre à cette version : espaces clients (interne), CSP (empreintes des scripts), indexation.
RUN mkdir -p /out/snippets /out/conf.d \
 && if [ "$KB_AUDIENCE" = "interne" ]; then \
      for d in dist/clients/*/; do n="$(basename "$d")"; \
        if [ -e "dist/interne/$n" ]; then echo "Collision entre la version interne et l'espace $n" >&2; exit 1; fi; \
        cp -r "$d" "dist/interne/$n"; done \
      && cp dist/clients-config/conf.d/acces-maps.conf /out/conf.d/ \
      && cp dist/clients-config/snippets/espaces-interne.conf dist/clients-config/snippets/garde-interne.conf /out/snippets/; \
    fi \
 && node scripts/csp.mjs "dist/$KB_AUDIENCE" --nginx > /out/snippets/csp.conf \
 && echo '# Accès ouvert : le contrôle se fait en amont (oauth2-proxy, reverse proxy).' > /out/snippets/access.conf \
 && echo '# HSTS posé par le proxy TLS.' > /out/snippets/hsts.conf \
 && if [ "$KB_AUDIENCE" = "public" ]; then \
      echo '# Version publique : indexable.' > /out/snippets/robots.conf; \
    else \
      echo 'add_header X-Robots-Tag "noindex, nofollow" always;' > /out/snippets/robots.conf; \
    fi \
 && mv "dist/$KB_AUDIENCE" /out/site
```

Dans l'étape serveur, après `COPY deploy/nginx/default.conf …`, ajouter `COPY --from=build /out/conf.d/ /etc/nginx/conf.d/`.

- [ ] **Step 3: `scripts/check-links.mjs`**

`const PROXY_PREFIXES = ['/oauth2/', '/_espaces/'];` avec le commentaire « Adresses servies par oauth2-proxy, ou par nginx hors des builds (page de choix des espaces). »

- [ ] **Step 4: Démonstration sur l'image interne (`deploy/docker-compose.clients-demo.yml`)**

```yaml
# Démonstration locale du site connecté : le simulateur de SSO (à la place d'oauth2-proxy) devant l'image
# interne de production (version interne + espaces clients, mêmes règles nginx).
#
#   npm run build:clients                    (personnes et table des comptes de la démonstration)
#   KB_DOCKER='sudo docker' npm run check:acces-clients   (construit l'image twake-academy-interne:demo, teste, arrête)
#   ou, pour naviguer : sudo docker compose -f deploy/docker-compose.clients-demo.yml up -d
#   → http://127.0.0.1:4330/   (VPS : ssh -L 4330:localhost:4330 <user>@<vps>) ; … down pour arrêter.

name: twake-academy-clients-demo

services:
  web:
    image: twake-academy-interne:demo
    read_only: true
    tmpfs:
      - /tmp
    volumes:
      - ../dist/clients-config/comptes:/etc/nginx/comptes:ro
    networks: [interne]

  sso:
    image: node:24.22.1-alpine
    command: ["node", "/app/simulateur-sso.mjs"]
    environment:
      KB_UPSTREAM: http://web:8080
      KB_PORT: "4330"
      KB_HOST: "0.0.0.0"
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

- [ ] **Step 5: `scripts/check-acces-clients.mjs`**

Avant `docker compose up`, construire l'image : `docker build -f deploy/Dockerfile --build-arg KB_AUDIENCE=interne --build-arg INTERNAL_SITE_URL=http://127.0.0.1:4330 --build-arg PUBLIC_SITE_URL=https://academy.twake.example -t twake-academy-interne:demo .` (même `KB_DOCKER`, sortie silencieuse sauf erreur), puis `docker run --rm twake-academy-interne:demo nginx -t` (doit réussir). Exiger `dist/clients-config/personas.json` et `dist/clients-config/comptes/comptes.conf`. Prendre un fichier JS/CSS de `dist/clients/docaposte/_astro/` et un de `dist/interne/_astro/` (après `npm run build:interne`, à exiger aussi). Remplacer la liste des attentes par :

```js
	const D = 'docaposte';
	const M = 'mauritius-telecom';
	await expect(undefined, '/fr/', 302, { location: '/oauth2/sign_in' });
	// Collaborateur par adresse (SSO).
	await expect('linagora', '/', 302, { location: '/fr/' });
	await expect('linagora', '/fr/', 200);
	await expect('linagora', `/_astro/${interneAsset}`, 200);
	await expect('linagora', '/_espaces/', 200);
	await expect('linagora', '/_espaces/en/', 200);
	await expect('linagora', `/${D}/fr/`, 200);
	await expect('linagora', `/${M}/fr/`, 200);
	// Collaborateur par groupe.
	await expect('linagora-equipe', '/_espaces/', 200);
	await expect('linagora-equipe', `/${M}/fr/`, 200);
	// Compte client Mauritius Telecom.
	await expect(M, '/', 302, { location: `/${M}/fr/` });
	await expect(M, '/fr/', 302, { location: `/${M}/fr/` });
	await expect(M, `/_astro/${interneAsset}`, 302, { location: `/${M}/fr/` });
	await expect(M, '/_espaces/', 302, { location: `/${M}/fr/` });
	await expect(M, `/${M}/fr/`, 200);
	await expect(M, `/${M}/fr/mon-espace/`, 200);
	await expect(M, `/${D}/fr/`, 403);
	await expect(M, `/${D}/_astro/${clientAsset}`, 403);
	await expect(M, `/${D}/pagefind/pagefind.js`, 403);
	await expect(M, `/${D}/fr/`, 403, { headers: { 'X-Forwarded-Email': 'pirate@linagora.com', 'X-Forwarded-Groups': `${D},linagora` } });
	// Compte client Docaposte.
	await expect(D, `/${D}/fr/`, 200);
	await expect(D, `/${M}/fr/`, 403);
	// Personne sans compte ni adresse collaborateur.
	await expect('inconnu', '/fr/', 403);
	await expect('inconnu', '/_espaces/', 403);
	await expect('inconnu', `/${D}/fr/`, 403);
	await expect('inconnu', '/inexistant/fr/', 403);
```

(le message final compte les attentes exécutées).

- [ ] **Step 6: Vérifier**

Run: `npm run check && npm run build:clients && KB_DOCKER='sudo docker' node scripts/check-acces-clients.mjs`
Expected: `npm run check` exit 0 ; `nginx -t` réussi dans l'image ; `check:acces-clients OK — 26 réponses conformes.`

- [ ] **Step 7: Commit**

```bash
git add deploy/nginx/default.conf deploy/Dockerfile scripts/check-links.mjs deploy/docker-compose.clients-demo.yml scripts/check-acces-clients.mjs
git commit -m "Image interne : espaces clients et règles du site connecté ; démonstration et contrôle d'accès sur l'image de production"
```

---

### Task 4: « Se connecter » et « Changer d'espace »

**Files:**
- Modify: `astro.config.mjs`, `src/env.d.ts`, `src/config/site.ts`, `src/lib/navigation.ts`, `src/overrides/Header.astro`, `src/components/MobileMenu.astro`, `src/components/UserAvatar.astro`, `src/content/i18n/fr.json`, `src/content/i18n/en.json`

**Interfaces:**
- Produces: `STAFF_EMAIL_DOMAIN: string` (`src/config/site.ts`, injecté par `__KB_STAFF_EMAIL_DOMAIN__`) ; `spacesUrl(locale): string` (adresse absolue sur le domaine interne) et `spacesPath(locale): string` (`/_espaces/` ou `/_espaces/en/`) dans `src/lib/navigation.ts` ; clés `kb.signIn`, `kb.user.switchSpace` ; clé `kb.staff` supprimée.

- [ ] **Step 1: Domaine collaborateurs**

`astro.config.mjs`, dans `vite.define` : `__KB_STAFF_EMAIL_DOMAIN__: JSON.stringify(process.env.STAFF_EMAIL_DOMAIN || 'linagora.com'),`. `src/env.d.ts` : `declare const __KB_STAFF_EMAIL_DOMAIN__: string;`. `src/config/site.ts` : `/** Domaine des adresses des collaborateurs (STAFF_EMAIL_DOMAIN), reconnu aussi par nginx. */ export const STAFF_EMAIL_DOMAIN: string = __KB_STAFF_EMAIL_DOMAIN__;`

- [ ] **Step 2: Adresses de la page de choix (`src/lib/navigation.ts`)**

```ts
/** Page de choix des espaces, sur le domaine interne (servie par nginx, collaborateurs seulement). */
export function spacesPath(locale: string): string {
	return locale === 'en' ? '/_espaces/en/' : '/_espaces/';
}

/** « Se connecter » depuis le site public : la page de choix, après la connexion par oauth2-proxy. */
export function spacesUrl(locale: string): string {
	return new URL(spacesPath(locale), SITE_URLS.interne).href;
}
```

- [ ] **Step 3: Textes**

`fr.json` : remplacer `"kb.staff": "Espace collaborateurs",` par `"kb.signIn": "Se connecter",` ; ajouter avant `"kb.user.signOut"` : `"kb.user.switchSpace": "Changer d'espace",`. `en.json` : `"kb.signIn": "Sign in",` ; `"kb.user.switchSpace": "Switch space",`.

- [ ] **Step 4: En-tête public (`src/overrides/Header.astro`)**

Le lien `<a class="kb-button-navy" href={otherVersionUrl(Astro.url.pathname, 'interne')}>` devient `href={spacesUrl(locale)}`, son texte `{t('kb.signIn')}` (icône `lock` inchangée). Importer `spacesUrl` ; retirer `otherVersionUrl` de l'import s'il n'est plus utilisé.

- [ ] **Step 5: Menu mobile (`src/components/MobileMenu.astro`)**

Branche publique : même lien (`spacesUrl(locale)`, `t('kb.signIn')`). Branche non publique : avant le lien « Se déconnecter », ajouter

```astro
				<a class="kb-menu__staff kb-menu__switch" href={spacesPath(locale)} data-kb-switch hidden={BUILD_KIND === 'client'}>
					<Icon name="arrow-right" size={17} />
					{t('kb.user.switchSpace')}
				</a>
```

(entourer les deux liens d'un `<Fragment>` ; importer `BUILD_KIND`, `spacesPath`, `spacesUrl`).

- [ ] **Step 6: Menu de l'avatar (`src/components/UserAvatar.astro`)**

Avant le lien « Se déconnecter » :

```astro
		<a class="kb-user-menu__switch" href={spacesPath(locale)} data-kb-switch hidden={BUILD_KIND === 'client'}>
			<Icon name="arrow-right" size={16} />
			{t('kb.user.switchSpace')}
		</a>
```

Dans le script, la réponse de `/oauth2/userinfo` étant typée `{ email?, preferredUsername?, user?, groups? }`, ajouter après `root.hidden = false;` :

```ts
				// « Changer d'espace » : collaborateurs seulement (adresse du domaine collaborateurs) ; nginx décide de l'accès.
				const domaine = root.dataset.staffDomain ?? '';
				if (domaine && user.email?.toLowerCase().endsWith(`@${domaine}`)) {
					document.querySelectorAll<HTMLElement>('[data-kb-switch]').forEach((lien) => (lien.hidden = false));
				}
```

et poser `data-staff-domain={STAFF_EMAIL_DOMAIN.toLowerCase()}` sur `<div class="kb-user" data-kb-user hidden>`. Style de `.kb-user-menu__switch` calqué sur `.kb-user-menu__signout` (même taille, même cible ≥ 44 px). Mettre à jour le commentaire d'en-tête du composant (builds interne et client ; « Changer d'espace »).

- [ ] **Step 7: Vérifier**

Run:
```bash
npm run check
grep -c 'href="https://academy-interne.twake.example/_espaces/"' dist/public/fr/index.html
grep -c 'Se connecter' dist/public/fr/index.html
grep -c 'href="/_espaces/"' dist/interne/fr/index.html
grep -o 'kb-user-menu__switch[^>]*hidden' dist/clients/docaposte/fr/index.html | head -1
```
Expected: exit 0 ; 1 ou plus ; 1 ou plus ; 1 ou plus (lien présent dans l'interne) ; une ligne (lien caché dans un espace client). Capture du haut de l'accueil public (1440×900) : bouton « Se connecter ».

- [ ] **Step 8: Commit**

```bash
git add astro.config.mjs src/env.d.ts src/config/site.ts src/lib/navigation.ts src/overrides/Header.astro src/components/MobileMenu.astro src/components/UserAvatar.astro src/content/i18n/fr.json src/content/i18n/en.json
git commit -m "« Se connecter » vers la page de choix ; « Changer d'espace » dans le menu de l'avatar et le menu mobile (collaborateurs)"
```

---

### Task 5: Page de connexion oauth2-proxy, comptes dans le cluster

**Files:**
- Create: `deploy/k8s/oauth2-proxy/sign_in.html`
- Modify: `deploy/k8s/secrets.yaml`, `deploy/k8s/interne.yaml`, `deploy/k8s/kustomization.yaml`, `scripts/deploy-k8s.sh`

**Interfaces:**
- Consumes: `scripts/comptes-clients.mjs` (tâche 1) ; OpenBao `twake-academy/comptes-clients` (`htpasswd`, `nginx-comptes`).
- Produces: `scripts/deploy-k8s.sh comptes [--reinitialiser <id>…]` ; `publier` refuse de déployer sans comptes dans OpenBao.

- [ ] **Step 1: Page de connexion (`deploy/k8s/oauth2-proxy/sign_in.html`)**

Gabarit Go d'oauth2-proxy (variables `{{.ProxyPrefix}}`, `{{.Redirect}}`, `{{.ProviderName}}`, `{{.CustomLogin}}`, `{{.StatusCode}}`) :

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Se connecter · Twake Academy</title>
<style>
body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f8f8f9; color: #2b2c30; }
header { background: #0a204a; color: #fff; padding: 20px 16px; }
header p { max-width: 880px; margin: 0 auto; font-weight: 700; font-size: 18px; }
main { max-width: 880px; margin: 40px auto; padding: 0 16px; }
h1 { color: #0a204a; font-size: 32px; margin: 0 0 24px; }
h1 span, h2 span, label span { color: #6b7488; font-weight: 400; font-size: .7em; margin-left: 8px; }
.voies { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
section { background: #fff; border: 1px solid #e5e6e9; border-radius: 16px; padding: 24px; }
h2 { color: #0a204a; font-size: 20px; margin: 0 0 12px; }
p.aide { color: #455269; font-size: 14px; margin: 0 0 16px; }
label { display: block; font-weight: 600; margin: 12px 0 6px; }
input { box-sizing: border-box; width: 100%; min-height: 44px; padding: 10px 12px; border: 1px solid #c9ccd3; border-radius: 12px; font: inherit; }
button { min-height: 44px; margin-top: 16px; padding: 10px 20px; border: 0; border-radius: 999px; background: #0a204a; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
button:focus-visible, input:focus-visible, a:focus-visible { outline: 2px solid #cd143b; outline-offset: 2px; }
.alerte { margin-top: 16px; padding: 12px 16px; border-radius: 12px; background: #fcf3f6; border: 1px solid #f3c6d2; color: #a3112f; }
footer { margin-top: 24px; }
footer a { color: #0a204a; font-weight: 600; }
</style>
</head>
<body>
<header><p>Twake Academy</p></header>
<main>
  <h1>Se connecter<span lang="en">Sign in</span></h1>
  <div class="voies">
    <section>
      <h2>Collaborateur LINAGORA<span lang="en">LINAGORA employee</span></h2>
      <p class="aide">Connexion avec votre compte LINAGORA. <span lang="en">Sign in with your LINAGORA account.</span></p>
      <form method="GET" action="{{.ProxyPrefix}}/start">
        <input type="hidden" name="rd" value="{{.Redirect}}">
        <button type="submit">Se connecter avec {{.ProviderName}}</button>
      </form>
    </section>
    {{ if .CustomLogin }}
    <section>
      <h2>Accès client<span lang="en">Customer access</span></h2>
      <p class="aide">Adresse e-mail et mot de passe reçus de LINAGORA. <span lang="en">E-mail address and password received from LINAGORA.</span></p>
      <form method="POST" action="{{.ProxyPrefix}}/sign_in" onsubmit="this.username.value = this.username.value.trim().toLowerCase();">
        <input type="hidden" name="rd" value="{{.Redirect}}">
        <label for="username">Adresse e-mail<span lang="en">E-mail address</span></label>
        <input type="email" id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required>
        <label for="password">Mot de passe<span lang="en">Password</span></label>
        <input type="password" id="password" name="password" autocomplete="current-password" required>
        <button type="submit">Accéder à mon espace</button>
      </form>
      {{ if eq .StatusCode 400 401 }}
      <p class="alerte" role="alert">{{ if eq .StatusCode 400 }}Indiquez votre adresse e-mail. <span lang="en">Enter your e-mail address.</span>{{ else }}Adresse e-mail ou mot de passe incorrect. <span lang="en">Wrong e-mail address or password.</span>{{ end }}</p>
      {{ end }}
    </section>
    {{ end }}
  </div>
  <footer><a href="https://twake-academy.twake.app/fr/">Retour au site public</a></footer>
</main>
</body>
</html>
```

- [ ] **Step 2: Vérifier la page avec oauth2-proxy en local**

Run (après `KB_DOCKER='sudo docker' node scripts/comptes-clients.mjs --essai`, qui produit `dist/clients-config/comptes-essai/htpasswd` et `mots-de-passe.txt`) :
```bash
sudo docker run -d --rm --name kb-oauth2-essai -p 127.0.0.1:4181:4180 \
  -v "$PWD/deploy/k8s/oauth2-proxy:/templates:ro" -v "$PWD/dist/clients-config/comptes-essai/htpasswd:/htpasswd:ro" \
  quay.io/oauth2-proxy/oauth2-proxy:v7.15.6 --provider=oidc --oidc-issuer-url=https://sso.linagora.com \
  --client-id=essai --client-secret=essai --cookie-secret=0123456789abcdef0123456789abcdef --cookie-secure=false \
  --email-domain=linagora.com --redirect-url=http://127.0.0.1:4181/oauth2/callback --upstream=static://200 \
  --http-address=0.0.0.0:4180 --htpasswd-file=/htpasswd --display-htpasswd-form=true --skip-provider-button=false \
  --custom-templates-dir=/templates --provider-display-name="Twake IAM"
sleep 3
curl -s http://127.0.0.1:4181/oauth2/sign_in | grep -c 'Accès client'
```
puis, sans afficher de secret (identifiant et mot de passe lus dans le fichier d'essai par le shell) :
```bash
U="$(head -1 dist/clients-config/comptes-essai/mots-de-passe.txt | cut -f2)"; P="$(head -1 dist/clients-config/comptes-essai/mots-de-passe.txt | cut -f3)"
curl -s -o /dev/null -w '%{http_code}\n' -c /tmp/kb-essai.cookies --data-urlencode "username=$U" --data-urlencode "password=$P" --data-urlencode 'rd=/' http://127.0.0.1:4181/oauth2/sign_in
curl -s -b /tmp/kb-essai.cookies http://127.0.0.1:4181/oauth2/userinfo | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const u=JSON.parse(s);console.log('user renseigné:', !!u.user, '| email vide:', !u.email)})"
curl -s -o /dev/null -w '%{http_code}\n' --data-urlencode "username=$U" --data-urlencode 'password=faux' http://127.0.0.1:4181/oauth2/sign_in
sudo docker stop kb-oauth2-essai; rm -f /tmp/kb-essai.cookies
```
Expected: `1` (page personnalisée) ; `302` (connexion du compte) ; `user renseigné: true | email vide: true` (identité conforme à la spécification) ; `401` (mauvais mot de passe). Si le gabarit personnalisé n'est pas pris (page anglaise d'origine) ou si l'adresse n'est pas vide, s'arrêter et le signaler (BLOCKED).

- [ ] **Step 3: Comptes dans le cluster (`deploy/k8s/secrets.yaml`)**

Ajouter à la fin :

```yaml
---
# Comptes clients (accès par identifiant et mot de passe) : scripts/deploy-k8s.sh comptes.
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: twake-academy-comptes
spec:
  refreshInterval: 1h
  secretStoreRef: { kind: SecretStore, name: openbao }
  target: { name: twake-academy-comptes }
  data:
    - secretKey: htpasswd
      remoteRef: { key: twake-academy/comptes-clients, property: htpasswd }
    - secretKey: comptes.conf
      remoteRef: { key: twake-academy/comptes-clients, property: nginx-comptes }
```

- [ ] **Step 4: Manifeste interne (`deploy/k8s/interne.yaml`)**

Conteneur nginx : `volumeMounts` + `{ name: comptes, mountPath: /etc/nginx/comptes, readOnly: true }` ; `volumes` + `- { name: comptes, secret: { secretName: twake-academy-comptes, items: [{ key: comptes.conf, path: comptes.conf }] } }`.

Conteneur oauth2-proxy : `OAUTH2_PROXY_SKIP_PROVIDER_BUTTON` passe à `"false"` ; ajouter
```yaml
            # Page de connexion à deux voies : SSO (collaborateurs) et comptes clients (fichier htpasswd).
            - { name: OAUTH2_PROXY_HTPASSWD_FILE, value: /etc/oauth2-proxy/htpasswd }
            - { name: OAUTH2_PROXY_DISPLAY_HTPASSWD_FORM, value: "true" }
            - { name: OAUTH2_PROXY_CUSTOM_TEMPLATES_DIR, value: /etc/oauth2-proxy/templates }
```
et les montages
```yaml
          volumeMounts:
            - { name: htpasswd, mountPath: /etc/oauth2-proxy/htpasswd, subPath: htpasswd, readOnly: true }
            - { name: templates, mountPath: /etc/oauth2-proxy/templates, readOnly: true }
      volumes:
        - { name: htpasswd, secret: { secretName: twake-academy-comptes, items: [{ key: htpasswd, path: htpasswd }] } }
        - { name: templates, configMap: { name: twake-academy-oauth2-templates } }
```

`deploy/k8s/kustomization.yaml`, `configMapGenerator` : ajouter
```yaml
  # Page de connexion d'oauth2-proxy (deux voies).
  - name: twake-academy-oauth2-templates
    files: [oauth2-proxy/sign_in.html]
```

Run: `~/bin/kubectl kustomize deploy/k8s | grep -c 'twake-academy-oauth2-templates\|twake-academy-comptes\|OAUTH2_PROXY_HTPASSWD_FILE'`
Expected: un nombre ≥ 5, sans erreur.

- [ ] **Step 5: Sous-commande `comptes` et garde de `publier` (`scripts/deploy-k8s.sh`)**

Ajouter, après la fonction `secrets()` :

```bash
# Comptes clients : création ou réinitialisation (mots de passe dans clients/<id>/mots-de-passe.local.txt),
# empreintes dans OpenBao (twake-academy/comptes-clients), puis rechargement par le cluster.
comptes() {
	local token
	token="$(bao_login rw)"
	KB_BAO_TOKEN="$token" KB_BAO_ADDR="$BAO_ADDR" KB_BAO_NAMESPACE="$BAO_NAMESPACE" KB_DOCKER="sudo docker" \
		node scripts/comptes-clients.mjs "$@"
	if k get externalsecret twake-academy-comptes >/dev/null 2>&1; then
		k annotate externalsecret twake-academy-comptes force-sync="$(date +%s)" --overwrite >/dev/null
		sleep 10
		k rollout restart deployment/twake-academy-oauth2-proxy deployment/twake-academy-interne
		k rollout status deployment/twake-academy-interne --timeout=300s
	fi
}
```

Dans `publier()`, juste après `token="$(bao_login ro)"` :

```bash
	# oauth2-proxy ne démarre pas sans fichier htpasswd : les comptes doivent exister dans OpenBao.
	if ! bao "$token" GET data/twake-academy/comptes-clients 2>/dev/null | jq -e '.data.data.htpasswd | length > 0' >/dev/null; then
		echo "Comptes clients absents d'OpenBao : lancez d'abord scripts/deploy-k8s.sh comptes." >&2
		exit 1
	fi
```

et dans le `case` final : `comptes) shift; comptes "$@" ;;` ; message d'usage `Usage : $0 [secrets|comptes|publier]`.

- [ ] **Step 6: Vérifier**

Run: `bash -n scripts/deploy-k8s.sh && npm run check`
Expected: syntaxe correcte ; exit 0.

- [ ] **Step 7: Commit**

```bash
git add deploy/k8s/oauth2-proxy/sign_in.html deploy/k8s/secrets.yaml deploy/k8s/interne.yaml deploy/k8s/kustomization.yaml scripts/deploy-k8s.sh
git commit -m "Production : page de connexion à deux voies (oauth2-proxy), comptes clients depuis OpenBao, sous-commande comptes"
```

---

### Task 6: Décision, documentation et vérification finale

**Files:**
- Modify: `docs/DECISIONS.md`, `README.md`

- [ ] **Step 1: Décision** — ajouter à la fin de `docs/DECISIONS.md` :

```markdown
- **Connexion à deux voies et passage entre espaces** — Michel (2026-11-21) : « Se connecter » remplace « Espace collaborateurs » ; collaborateurs par le SSO, clients par identifiant et mot de passe ; un collaborateur choisit son espace, un client arrive dans le sien. — Un seul domaine connecté (`twake-academy-interne.twake.app`) : version interne à la racine, espaces sous `/<id>/` ; oauth2-proxy affiche une page à deux voies (OIDC + htpasswd) ; nginx reconnaît le collaborateur à son adresse (`@linagora.com`, fournie par le SSO seul) et le compte client à son identifiant (table secrète) ; la version interne est gardée par nginx. Comptes créés depuis les invités (`scripts/deploy-k8s.sh comptes`), empreintes bcrypt dans OpenBao, mots de passe en fichier local. — Conception : `docs/superpowers/specs/2026-11-21-connexion-espaces-design.md`.
```

- [ ] **Step 2: README** — dans la section « Espaces clients (prototype) », ajouter :

```markdown
En production, les espaces sont servis par l'image interne sous `https://twake-academy-interne.twake.app/<id>/`. « Se connecter » (site public) mène à la page de connexion : collaborateur LINAGORA par le SSO, client par adresse e-mail et mot de passe.

- `scripts/deploy-k8s.sh comptes` crée les comptes des personnes invitées (mots de passe dans `clients/<id>/mots-de-passe.local.txt`, à transmettre, jamais versionné) ; `--reinitialiser <id>` en régénère ; à lancer avant le premier `scripts/deploy-k8s.sh` ;
- `KB_DOCKER='sudo docker' npm run check:acces-clients` vérifie les accès sur l'image interne (simulateur de SSO).
```

- [ ] **Step 3: Vérification finale**

Run: `npm run check && npm run build:clients && KB_DOCKER='sudo docker' node scripts/check-acces-clients.mjs && git status --short`
Expected: exit 0 ; contrôle d'accès OK ; seuls `docs/DECISIONS.md` et `README.md` modifiés.

- [ ] **Step 4: Commit**

```bash
git add docs/DECISIONS.md README.md
git commit -m "Connexion : décision et mode d'emploi"
```

---

## Après le plan (contrôleur, avec l'accord déjà donné par Michel)

1. Fusionner la branche dans `main` (vérifier `npm run check` sur le résultat), pousser le SHA vérifié.
2. Depuis la copie principale (qui contient les fichiers d'invités) : `scripts/deploy-k8s.sh comptes` — crée les comptes dans OpenBao et les fichiers locaux de mots de passe.
3. Déployer depuis un clone propre du SHA (`<clone>/scripts/deploy-k8s.sh`).
4. Vérifier en production : page de connexion à deux voies ; connexion d'un compte client (mot de passe lu dans son fichier par le shell, jamais affiché) → `/<id>/fr/` ; refus de l'autre espace et de `/fr/` (redirection vers son espace).
5. Donner à Michel l'emplacement des fichiers de mots de passe à transmettre.
