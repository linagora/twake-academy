# Connexion et passage d'un espace à l'autre — conception

Date : 2026-11-21. Complète `docs/superpowers/specs/2026-11-21-espaces-clients-design.md` (prototype des espaces clients, en place sur `main`). Demande de Michel : le bouton « Espace collaborateurs » du site public devient « Se connecter » ; une fois connecté, un collaborateur LINAGORA choisit la version interne ou l'un des espaces clients (Docaposte, Mauritius Telecom, et ceux qui viendront), et peut passer de l'un à l'autre ; mise en production comprise.

## Décisions de Michel (2026-11-21)

| Sujet | Décision |
|---|---|
| Qui se connecte pour l'instant | Les collaborateurs LINAGORA seulement (adresse `@linagora.com`) ; ils voient tous les espaces, ce qui permet de « se faire passer » pour Docaposte ou Mauritius Telecom. Aucun compte externe tant que l'équipe Twake IAM n'a pas branché les clients |
| Où sont les espaces clients | Sur le domaine interne existant, derrière le même oauth2-proxy : `https://twake-academy-interne.twake.app/docaposte/…`, `/mauritius-telecom/…` (approche A) |
| Après « Se connecter » | Une page de choix : « Version interne LINAGORA » puis un espace par client |
| Changer d'espace | Entrée « Changer d'espace » dans le menu de l'avatar (et le menu mobile), qui ramène à la page de choix |

## Parcours

1. Site public, en-tête (et menu mobile) : bouton « Se connecter » (FR) / « Sign in » (EN), icône cadenas, vers `https://twake-academy-interne.twake.app/_espaces/` (page anglaise : `/_espaces/en/`). Le bouton ne figure que dans le build public, comme l'ancien.
2. oauth2-proxy demande la connexion Twake IAM (`sso.linagora.com`, domaine d'adresse `linagora.com`, inchangé), puis sert la page de choix.
3. Page de choix (`/_espaces/`, `/_espaces/en/`) : en-tête Twake Academy, une carte « Version interne LINAGORA » (lien `/fr/`, ou `/en/`) puis une carte par client (nom, nombre de modules, lien `/<id>/fr/` ou `/<id>/en/`), dans l'ordre alphabétique des identifiants. Page statique générée par `npm run build:clients`, hors des builds Astro : la version interne ne contient toujours aucun nom de client.
4. Version interne : le menu de l'avatar gagne « Changer d'espace » (lien vers `/_espaces/` selon la langue) ; le menu mobile aussi, au-dessus de « Se déconnecter ».
5. Espace client : même entrée, affichée seulement si l'adresse de la personne (lue sur `/oauth2/userinfo`, comme l'avatar) se termine par `@` + domaine collaborateurs. C'est un confort d'affichage : l'accès à `/_espaces/` est décidé par nginx.

## Contrôle d'accès en production

Un seul serveur nginx (image interne) sert la version interne à la racine, comme aujourd'hui, et les espaces sous `/<id>/` :

- Collaborateur (`$kb_staff = 1`) : adresse transmise par oauth2-proxy (`X-Forwarded-Email`) qui se termine par `@<domaine collaborateurs>` (`STAFF_EMAIL_DOMAIN`, défaut `linagora.com`), ou groupe collaborateurs dans `X-Forwarded-Groups` (`CLIENTS_STAFF_GROUP`, règle existante).
- `/<id>/…` : collaborateur, ou membre du groupe du client (règle existante, pour plus tard) ; sinon 403 et page de refus.
- `/_espaces/…` : collaborateurs seulement.
- La version interne (racine) reste protégée comme aujourd'hui par oauth2-proxy (domaine `linagora.com`). Le jour où oauth2-proxy acceptera des personnes extérieures, la racine devra aussi exiger `$kb_staff` (hors du périmètre).

Configuration générée par `npm run build:clients` (à côté de la configuration de démonstration existante) :

- `conf.d/acces-maps.conf` : la variable collaborateur combine désormais l'adresse et le groupe ;
- `snippets/espaces-interne.conf` : emplacements `/<id>/` et `/_espaces/`, sans `location = /` (la racine reste celle de la version interne), avec la page de refus (`/_refus/`) en `error_page 403` ;
- `deploy/nginx/default.conf` inclut `snippets/espaces-interne*.conf` : absent de l'image publique, présent dans l'image interne.

La démonstration locale (`deploy/nginx/clients.conf`, simulateur) garde sa page d'arrivée sur `/` et reçoit la même règle d'adresse ; le simulateur gagne une personne « Collaborateur LINAGORA (par adresse) » sans groupe, d'adresse `@linagora.com`.

## Image et déploiement

- `deploy/Dockerfile`, branche interne : construit aussi les espaces clients (`npm run build:clients` avec `CLIENTS_SITE_URL` = `INTERNAL_SITE_URL`), lance `check-leaks --clients` et `check-links --clients`, copie chaque `dist/clients/<id>/`, `_espaces/` et `_refus/` à côté de la version interne, ajoute `acces-maps.conf` et `espaces-interne.conf` à la configuration nginx, et calcule la CSP sur l'ensemble.
- Aucun identifiant de client ne peut entrer en collision avec un chemin de la version interne : `pagefind` rejoint les identifiants réservés (avec les langues et `oauth2`).
- Manifestes Kubernetes, oauth2-proxy et client OIDC : inchangés. `scripts/deploy-k8s.sh` : inchangé (il construit déjà l'image interne avec `INTERNAL_SITE_URL`).
- `check-links` : `/_espaces/` est servi par nginx hors des builds, comme `/oauth2/` ; il est exempté.

## Tests

- Générateur nginx : variable collaborateur par adresse (motif ancré sur `@domaine` en fin d'adresse, domaine échappé, insensible à la casse) et par groupe ; variante sans `location = /` ; page de choix FR et EN (lien interne, un lien par client, aucun nom dans la page de refus).
- `STAFF_EMAIL_DOMAIN` validé (lettres, chiffres, points, tirets).
- Contrôle d'accès de la démonstration (`npm run check:acces-clients`) : la personne « par adresse » accède aux deux espaces et à `/_espaces/` ; une adresse d'un autre domaine sans groupe est refusée.
- Image interne construite localement avant le déploiement : `nginx -t` dans le conteneur, puis requêtes avec un en-tête `X-Forwarded-Email` (adresse LINAGORA → 200 sur `/docaposte/fr/`, `/_espaces/` et `/fr/` ; autre domaine → 403 sur `/docaposte/fr/` et `/_espaces/`).
- `npm run check` : inchangé dans son principe (fuite et liens sur public, interne, chaque client).

## Hors du périmètre

Comptes et accès réels des personnes de Docaposte et de Mauritius Telecom (équipe Twake IAM), domaine dédié aux espaces clients, protection de la racine interne par `$kb_staff`.
