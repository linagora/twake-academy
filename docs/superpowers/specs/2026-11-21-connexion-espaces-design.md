# Connexion et passage d'un espace à l'autre — conception

Date : 2026-11-21. Complète `docs/superpowers/specs/2026-11-21-espaces-clients-design.md` (prototype des espaces clients, en place sur `main`). Demande de Michel : le bouton « Espace collaborateurs » du site public devient « Se connecter » ; une page de connexion à deux voies laisse entrer les collaborateurs LINAGORA (SSO) et les clients (identifiant et mot de passe) ; un client arrive dans son espace ; un collaborateur arrive sur la version interne et peut passer dans Docaposte, Mauritius Telecom et les suivants ; mise en production comprise.

## Décisions de Michel (2026-11-21)

| Sujet | Décision |
|---|---|
| Périmètre | Jusqu'à la production : image, manifestes Kubernetes, configuration d'oauth2-proxy, secret |
| Domaine | Un seul domaine connecté, le domaine interne actuel `twake-academy-interne.twake.app` : la version interne reste à la racine (adresses inchangées), les espaces sous `/docaposte/`, `/mauritius-telecom/`… derrière le même oauth2-proxy ; nginx aiguille |
| En-tête public | « Espace collaborateurs » devient « Se connecter » |
| Page de connexion | Deux voies : « Collaborateur LINAGORA » → SSO Twake IAM (OIDC `sso.linagora.com`, collaborateurs reconnus à l'adresse `@linagora.com`, comme aujourd'hui) ; « Accès client » → identifiant et mot de passe vérifiés dans un fichier (pas de Twake IAM pour les clients dans un premier temps), mots de passe chiffrés, fichier hors de Git (secret en production) |
| Après connexion | Un client va dans son espace ; un collaborateur arrive sur la version interne et peut passer dans les espaces clients ; « Changer d'espace » réservé aux collaborateurs : un client ne voit jamais la liste des autres |

## Parcours

1. Site public, en-tête (et menu mobile) : bouton « Se connecter » (FR) / « Sign in » (EN), icône cadenas, vers `https://twake-academy-interne.twake.app/_espaces/` (page anglaise : `/_espaces/en/`). Le bouton ne figure que dans le build public, comme l'ancien.
2. oauth2-proxy affiche sa page de connexion personnalisée, en français et en anglais : bouton « Collaborateur LINAGORA — se connecter avec Twake IAM » et formulaire « Accès client » (adresse e-mail, mot de passe). Erreurs 400 et 401 traduites.
3. Après connexion, oauth2-proxy renvoie vers la page demandée (`/_espaces/`) ; nginx aiguille :
   - collaborateur → page de choix : carte « Version interne LINAGORA » (lien `/fr/` ou `/en/`) puis une carte par client (nom, nombre de modules, lien `/<id>/fr/` ou `/<id>/en/`) ;
   - client → redirection vers son espace `/<id>/fr/`, ou `/<id>/en/` s'il vient d'une page anglaise (chemin `/en/…` ou `/_espaces/en/`) ;
   - autre → refus (403).
4. Version interne : le menu de l'avatar et le menu mobile gagnent « Changer d'espace » (lien vers `/_espaces/` selon la langue).
5. Espace client : même entrée, affichée seulement si `/oauth2/userinfo` renvoie une adresse qui se termine par `@` + domaine collaborateurs ; les comptes clients n'ont pas d'adresse de session, ils ne la voient jamais. L'accès à `/_espaces/` reste décidé par nginx.
6. « Se déconnecter » ramène au site public, comme aujourd'hui.

La page de choix est une page statique générée par `npm run build:clients`, hors des builds Astro : la version interne ne contient toujours aucun nom de client.

## Identités transmises par oauth2-proxy (vérifié dans la documentation d'oauth2-proxy)

- Collaborateur (OIDC) : `X-Forwarded-Email` = adresse `@linagora.com` (filtre `--email-domain` appliqué).
- Client (formulaire htpasswd, `ManualSignIn`) : session sans adresse ; `X-Forwarded-User` = identifiant saisi, `X-Forwarded-Email` vide. Le filtre `--email-domain` ne s'applique pas à ces sessions (il n'est évalué que si l'adresse de session n'est pas vide).
- Un compte client ne peut donc jamais être pris pour un collaborateur : nginx reconnaît les collaborateurs à leur adresse, que seul le SSO fournit. Par défense en profondeur, un identifiant client ne peut pas se terminer par `@` + domaine collaborateurs.
- oauth2-proxy retire les en-têtes `X-Forwarded-*` envoyés par le navigateur (`--skip-auth-strip-headers`, vrai par défaut) ; nginx n'est joignable que par lui (NetworkPolicy existante).

## Contrôle d'accès (nginx)

- `$kb_staff = 1` : `X-Forwarded-Email` se termine par `@<STAFF_EMAIL_DOMAIN>` (défaut `linagora.com`, insensible à la casse), ou groupe collaborateurs dans `X-Forwarded-Groups` (`CLIENTS_STAFF_GROUP`, règle existante, pour plus tard).
- `$kb_compte` : identifiant du client du compte, d'après `X-Forwarded-User`, via une table chargée d'un fichier secret (`map … { include /etc/nginx/comptes/*.conf; }`) ; vide sans fichier. Seules les sessions sans adresse (formulaire htpasswd) sont lues ainsi : une session SSO n'est jamais prise pour un compte client, même si son identifiant coïncide avec un identifiant de la table.
- `/<id>/…` : collaborateur, ou compte de ce client, ou groupe de ce client (règle existante) ; sinon 403 et page de refus.
- `/_espaces/…` : collaborateur → page ; compte client → 302 vers son espace, en anglais s'il vient d'une page anglaise ; sinon 403. Un compte dont le client n'est pas dans l'image reçoit 403 (pas de redirection vers un espace inexistant).
- `map_hash_bucket_size 256;` figure dans `acces-maps.conf` : sans cela nginx refuse de démarrer avec un identifiant de 47 caractères ou plus.
- Racine (version interne, tous ses chemins : `/`, `/fr/…`, `/en/…`, `/_astro/`, `/pagefind/`…) : collaborateurs seulement ; un compte client est redirigé vers son espace, toute autre personne reçoit 403. oauth2-proxy laissant désormais entrer des clients, cette garde est obligatoire.
- La page de refus (`/_refus/`) ne nomme aucun client.

Configuration générée par `npm run build:clients` (à côté de la configuration de démonstration) :

- `conf.d/acces-maps.conf` : collaborateur (adresse ou groupe), compte (table incluse), accès par client, aiguillage ;
- `snippets/espaces-interne.conf` : emplacements `/<id>/`, `/_espaces/`, `/_refus/`, sans `location = /` ;
- `snippets/garde-interne.conf` : garde de la version interne, incluse dans les emplacements de `deploy/nginx/default.conf` par `include …/garde-interne*.conf` (absent de l'image publique, donc sans effet sur le site public).

## Comptes clients

- Source : `clients/<id>/invites.local.yml` (`nom`, `email`), ignoré par Git et Docker. L'identifiant de connexion est l'adresse e-mail de la personne.
- `node scripts/comptes-clients.mjs` (avec un accès OpenBao en écriture, comme `scripts/deploy-k8s.sh secrets`) :
  - lit les comptes déjà enregistrés dans OpenBao (`twake-academy/comptes-clients`) ;
  - crée un mot de passe aléatoire pour chaque nouvelle personne (et pour celles qu'on demande de réinitialiser), l'écrit en clair dans `clients/<id>/mots-de-passe.local.txt` (ignoré par Git et Docker) pour que Michel le transmette, jamais dans le terminal ni dans un commit ;
  - chiffre les mots de passe en bcrypt (`htpasswd -B`, outil lancé dans le conteneur officiel `httpd`) ;
  - écrit dans OpenBao `twake-academy/comptes-clients` : `htpasswd` (pour oauth2-proxy) et `nginx-comptes` (lignes `"identifiant" id-client;` pour nginx) ; retire les personnes qui ne figurent plus dans les fichiers, seulement avec `--retirer` (sans l'option, le script s'arrête avant toute écriture) ;
  - refuse de s'exécuter si `clients/<id>/invites.local.yml` manque alors que des comptes de ce client existent déjà dans OpenBao (copie du dépôt sans les fichiers d'invités) ; un identifiant fait au plus 200 caractères ; les messages citent le client et la position de la personne, jamais son nom ni son adresse.
- Cluster : une `ExternalSecret` `twake-academy-comptes` (même `SecretStore` OpenBao que les autres secrets) produit le secret Kubernetes ; oauth2-proxy monte `htpasswd`, nginx monte `nginx-comptes` dans `/etc/nginx/comptes/`. Les deux fichiers sont montés en `subPath` : oauth2-proxy et nginx relisent les comptes à leur redémarrage, que `scripts/deploy-k8s.sh comptes` déclenche après la resynchronisation effective du secret.
- Données personnelles : adresses et empreintes seulement dans OpenBao et le secret Kubernetes ; ni dans Git, ni dans les images.

## oauth2-proxy (manifeste interne)

- `OAUTH2_PROXY_SKIP_PROVIDER_BUTTON` passe à `false` (la page de connexion s'affiche au lieu d'aller directement au SSO).
- `OAUTH2_PROXY_HTPASSWD_FILE=/etc/oauth2-proxy/htpasswd`, `OAUTH2_PROXY_DISPLAY_HTPASSWD_FORM=true`.
- `OAUTH2_PROXY_CUSTOM_TEMPLATES_DIR=/etc/oauth2-proxy/templates` : `sign_in.html` (page à deux voies, FR et EN, charte Twake Academy, styles en ligne, sans ressource externe) depuis un ConfigMap généré à partir de `deploy/k8s/oauth2-proxy/sign_in.html`.
- `OAUTH2_PROXY_PROVIDER_DISPLAY_NAME` : « Twake IAM » (inchangé, utilisé par la page).
- Domaine d'adresse, client OIDC, cookie, redirection : inchangés.

## Image et déploiement

- `deploy/Dockerfile`, branche interne : construit aussi les espaces clients (`npm run build:clients`, `CLIENTS_SITE_URL` = `INTERNAL_SITE_URL`), lance `check-leaks --clients` et `check-links --clients`, copie chaque `dist/clients/<id>/`, `_espaces/` et `_refus/` à côté de la version interne, ajoute `acces-maps.conf`, `espaces-interne.conf` et `garde-interne.conf`, et calcule la CSP sur l'ensemble.
- `pagefind` rejoint les identifiants de client réservés (avec les langues et `oauth2`) ; les autres chemins de la version interne contiennent un point ou commencent par `_`, interdits dans un identifiant.
- `scripts/deploy-k8s.sh` : nouvelle sous-commande `comptes` (lance `scripts/comptes-clients.mjs`) ; le déploiement applique en plus l'`ExternalSecret` et le ConfigMap de la page de connexion.
- `check-links` : `/_espaces/` est servi par nginx hors des builds, comme `/oauth2/` ; il est exempté.
- Sondes (`HEALTHCHECK` de l'image, `readinessProbe` et `livenessProbe` de nginx) sur `/_sante` : 204, sans contenu, hors garde (la garde refuserait les sondes, qui n'ont pas d'identité).

## Démonstration locale

La démonstration reproduit la production : un seul nginx sert la version interne et les espaces avec la même configuration, derrière le simulateur de SSO. Personnes du simulateur : collaborateur (adresse `@linagora.com`, sans groupe), comptes clients (identifiant = adresse de l'invité ou générique, sans adresse de session, `X-Forwarded-User` seulement), inconnu. Le simulateur ne simule pas la page de connexion d'oauth2-proxy.

## Tests

- Générateur nginx : collaborateur par adresse (motif ancré, domaine échappé, insensible à la casse) ou par groupe ; table des comptes incluse ; accès par client (collaborateur, compte, groupe) ; garde interne ; aiguillage de `/_espaces/` ; page de choix FR et EN ; page de refus sans nom de client.
- Comptes : validation des identifiants (forme d'adresse, pas le domaine collaborateurs, pas de doublon entre clients), lignes `nginx-comptes` échappées, conservation des comptes existants, retrait des comptes supprimés, mots de passe jamais affichés.
- Contrôle d'accès de la démonstration (`npm run check:acces-clients`), sur la topologie de production : collaborateur → 200 sur `/fr/`, les deux espaces et `/_espaces/` ; compte Docaposte → 302 de `/` et de `/_espaces/` vers `/docaposte/fr/`, 200 sur `/docaposte/fr/`, 403 sur `/mauritius-telecom/fr/`, 302 de `/fr/` vers son espace ; inconnu → 403 partout ; en-têtes forgés ignorés.
- Image interne construite localement avant le déploiement : `nginx -t` dans le conteneur.
- Après déploiement : page de connexion à deux voies servie ; connexion d'un compte client avec son mot de passe (curl) → son espace, refus de l'autre espace et de la racine.
- `npm run check` : inchangé dans son principe.

## Hors du périmètre

Comptes clients dans Twake IAM ou fédération de leur SSO, domaine dédié, changement de mot de passe par le client lui-même (Michel réinitialise par `scripts/comptes-clients.mjs`).
