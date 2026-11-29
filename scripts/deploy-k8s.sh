#!/usr/bin/env bash
# Publie Twake Academy sur le cluster Kubernetes (namespace twake-academy, Scaleway) :
#   version publique → https://twake-academy.twake.app
#   version interne  → https://twake-academy-interne.twake.app (oauth2-proxy + Twake IAM)
#   serveur MCP      → https://twake-academy.twake.app/mcp (recherche dans le contenu public, voir mcp/README.md)
#
#   scripts/deploy-k8s.sh secrets   pose l'accès OpenBao du cluster et la clé du cookie oauth2-proxy
#   scripts/deploy-k8s.sh comptes [--reinitialiser <id>…]  crée ou réinitialise les comptes clients (OpenBao), puis recharge le cluster
#   scripts/deploy-k8s.sh           construit les trois images (tests de fuite compris), les pousse
#                                   dans Harbor, puis applique deploy/k8s
#
# Les secrets vivent dans OpenBao (https://obao.linagora.com, namespace twakeacademy/demos, moteur secret/) :
#   harbor/twake-academy-demos/robots/robot-push   pousser les images (ce script)
#   harbor/twake-academy-demos/robots/robot-pull   tirer les images (cluster, via External Secrets)
#   twake-academy/oauth2                           issuer-url, client-id, client-secret, email-domains,
#                                                  cookie-secret (cluster, via External Secrets)
#   twake-academy/comptes-clients                  htpasswd, nginx-comptes (cluster, via External Secrets ;
#                                                  écrit par « comptes »)
#
# Accès à OpenBao par AppRole : variables BAO_ROLE_ID / BAO_SECRET_ID (CI), sinon fichiers
# ~/.config/twake-academy-deploy/openbao-{ro,rw}-{role-id,secret-id} (dossier 700, fichiers 600).
# Le cluster reçoit l'AppRole en lecture seule ; l'écriture ne sert qu'à « secrets » et « comptes ».
set -euo pipefail

cd "$(dirname "$0")/.."

CONF="${KB_DEPLOY_CONF:-$HOME/.config/twake-academy-deploy}"
export KUBECONFIG="${KUBECONFIG:-$HOME/.kube/twake-academy.yaml}"
KUBECTL="${KUBECTL:-$(command -v kubectl || echo "$HOME/bin/kubectl")}"
BAO_ADDR="${BAO_ADDR:-https://obao.linagora.com}"
BAO_NAMESPACE="${BAO_NAMESPACE:-twakeacademy/demos}"
REGISTRY=harbor.linagora.com/twake-academy-demos
PUBLIC_SITE_URL=https://twake-academy.twake.app
INTERNAL_SITE_URL=https://twake-academy-interne.twake.app

k() { "$KUBECTL" -n twake-academy "$@"; }
fichier() {
	if [ ! -s "$CONF/$1" ]; then echo "Fichier manquant ou vide : $CONF/$1" >&2; exit 1; fi
	tr -d '\n' < "$CONF/$1"
}

# Jeton OpenBao (ro ou rw), jamais affiché.
bao_login() {
	local role="${BAO_ROLE_ID:-}" secret="${BAO_SECRET_ID:-}"
	[ -n "$role" ] || role="$(fichier "openbao-$1-role-id")"
	[ -n "$secret" ] || secret="$(fichier "openbao-$1-secret-id")"
	jq -n --arg r "$role" --arg s "$secret" '{role_id: $r, secret_id: $s}' \
		| curl -fsS -H "X-Vault-Namespace: $BAO_NAMESPACE" -X POST --data @- "$BAO_ADDR/v1/auth/approle/login" \
		| jq -er .auth.client_token
}
bao() { # bao <jeton> <méthode> <chemin> [corps JSON sur l'entrée standard]
	curl -fsS -H "X-Vault-Token: $1" -H "X-Vault-Namespace: $BAO_NAMESPACE" -X "$2" \
		${4:+-H 'Content-Type: application/merge-patch+json'} ${4:+--data @-} "$BAO_ADDR/v1/secret/$3"
}

secrets() {
	local token
	# Accès du cluster à OpenBao : AppRole en lecture seule.
	k create secret generic openbao-approle \
		--from-file=role-id=<(fichier openbao-ro-role-id) --from-file=secret-id=<(fichier openbao-ro-secret-id) \
		--dry-run=client -o yaml | k apply -f -

	# Clé du cookie oauth2-proxy : créée une fois dans OpenBao, conservée ensuite.
	token="$(bao_login rw)"
	if ! bao "$token" GET data/twake-academy/oauth2 2>/dev/null | jq -e '.data.data["cookie-secret"]' >/dev/null; then
		local cle
		cle="$(openssl rand -base64 32 | tr -- '+/' '-_' | tr -d '\n')"
		if bao "$token" GET data/twake-academy/oauth2 >/dev/null 2>&1; then
			jq -n --arg c "$cle" '{data: {"cookie-secret": $c}}' | bao "$token" PATCH data/twake-academy/oauth2 patch >/dev/null
		else
			jq -n --arg c "$cle" '{data: {"cookie-secret": $c}}' | curl -fsS -H "X-Vault-Token: $token" \
				-H "X-Vault-Namespace: $BAO_NAMESPACE" -X POST --data @- "$BAO_ADDR/v1/secret/data/twake-academy/oauth2" >/dev/null
		fi
		echo "Clé du cookie oauth2-proxy créée dans OpenBao (twake-academy/oauth2)."
	fi
	echo "Champs de twake-academy/oauth2 : $(bao "$token" GET data/twake-academy/oauth2 | jq -c '.data.data | keys')"
}

# Comptes clients : création ou réinitialisation (mots de passe dans clients/<id>/mots-de-passe.local.txt),
# empreintes dans OpenBao (twake-academy/comptes-clients), puis rechargement par le cluster.
comptes() {
	local token
	token="$(bao_login rw)"
	KB_BAO_TOKEN="$token" KB_BAO_ADDR="$BAO_ADDR" KB_BAO_NAMESPACE="$BAO_NAMESPACE" KB_DOCKER="sudo docker" \
		node scripts/comptes-clients.mjs "$@"
	local err avant apres pret essais=0
	if ! err="$(k get externalsecret twake-academy-comptes 2>&1 >/dev/null)"; then
		if grep -q NotFound <<<"$err"; then
			echo "ExternalSecret twake-academy-comptes absente : le premier scripts/deploy-k8s.sh publier chargera les comptes."
			return 0
		fi
		echo "Lecture de l'ExternalSecret twake-academy-comptes impossible : $err" >&2
		exit 1
	fi
	# Redémarrage seulement après une vraie resynchronisation : htpasswd est monté en subPath et nginx ne relit pas comptes.conf.
	avant="$(k get externalsecret twake-academy-comptes -o jsonpath='{.status.refreshTime}')"
	k annotate externalsecret twake-academy-comptes force-sync="$(date +%s)" --overwrite >/dev/null
	while :; do
		apres="$(k get externalsecret twake-academy-comptes -o jsonpath='{.status.refreshTime}')"
		pret="$(k get externalsecret twake-academy-comptes -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}')"
		if [ "$apres" != "$avant" ] && [ "$pret" = "True" ]; then break; fi
		essais=$((essais + 1))
		if [ "$essais" -ge 30 ]; then
			echo "La synchronisation du secret des comptes n'a pas abouti : pods non redémarrés." >&2
			exit 1
		fi
		sleep 3
	done
	k rollout restart deployment/twake-academy-oauth2-proxy deployment/twake-academy-interne
	k rollout status deployment/twake-academy-oauth2-proxy --timeout=300s
	k rollout status deployment/twake-academy-interne --timeout=300s
}

publier() {
	local token tag audience robot lecture manifestes
	if [ -n "$(git status --porcelain)" ]; then
		echo "Arbre de travail modifié : faire un commit avant de publier (le tag d'image est le commit)." >&2
		exit 1
	fi
	tag="$(git rev-parse --short=12 HEAD)"
	docker_() { sudo docker --config "$CONF/docker" "$@"; }
	token="$(bao_login ro)"
	# oauth2-proxy ne démarre pas sans fichier htpasswd : les comptes doivent exister dans OpenBao.
	# 404 = absent ; toute autre erreur de lecture (droits de l'AppRole…) est signalée à part, sans afficher le secret.
	if ! lecture="$(bao "$token" GET data/twake-academy/comptes-clients 2>/dev/null)"; then
		if curl -sS -o /dev/null -w '%{http_code}' -H "X-Vault-Token: $token" -H "X-Vault-Namespace: $BAO_NAMESPACE" \
			"$BAO_ADDR/v1/secret/data/twake-academy/comptes-clients" | grep -q '^404$'; then
			echo "Comptes clients absents d'OpenBao : lancez d'abord scripts/deploy-k8s.sh comptes." >&2
		else
			echo "Lecture de twake-academy/comptes-clients impossible (droits de l'AppRole en lecture ?)." >&2
		fi
		exit 1
	fi
	if ! jq -e '(.data.data.htpasswd | length > 0) and (.data.data["nginx-comptes"] | length > 0)' <<<"$lecture" >/dev/null; then
		echo "Comptes clients absents d'OpenBao : lancez d'abord scripts/deploy-k8s.sh comptes." >&2
		exit 1
	fi
	unset lecture
	robot="$(bao "$token" GET data/harbor/twake-academy-demos/robots/robot-push)"
	jq -r .data.data.TOKEN <<<"$robot" \
		| docker_ login "${REGISTRY%%/*}" --username "$(jq -r .data.data.ROBOT_NAME <<<"$robot")" --password-stdin >/dev/null
	unset robot

	# Le build de l'image publique échoue si check:leaks ou check:links échoue.
	for audience in public interne; do
		docker_ build -f deploy/Dockerfile \
			--build-arg KB_AUDIENCE="$audience" \
			--build-arg PUBLIC_SITE_URL="$PUBLIC_SITE_URL" \
			--build-arg INTERNAL_SITE_URL="$INTERNAL_SITE_URL" \
			-t "$REGISTRY/twake-academy-$audience:$tag" .
		docker_ push "$REGISTRY/twake-academy-$audience:$tag"
	done
	# Serveur MCP : mêmes arguments que l'image publique, dont il réutilise le build (cache) ; son index est
	# tiré de ce build public et ne sort pas si le test de fuite de l'index (check-index) échoue.
	docker_ build -f deploy/Dockerfile --target mcp \
		--build-arg KB_AUDIENCE=public \
		--build-arg PUBLIC_SITE_URL="$PUBLIC_SITE_URL" \
		--build-arg INTERNAL_SITE_URL="$INTERNAL_SITE_URL" \
		-t "$REGISTRY/twake-academy-mcp:$tag" .
	docker_ push "$REGISTRY/twake-academy-mcp:$tag"

	# deploy/k8s avec les images de ce commit (kustomize refuse un calque hors du dépôt), rendu une fois.
	manifestes="$("$KUBECTL" kustomize deploy/k8s \
		| sed -E "s#^( +(- )?image: )twake-academy-(public|interne|mcp)\$#\\1$REGISTRY/twake-academy-\\3:$tag#")"
	# Phase 1, sans oauth2-proxy : la garde nginx de l'image interne doit être en place avant que la nouvelle
	# page de connexion laisse entrer des clients.
	"$KUBECTL" apply -l 'app.kubernetes.io/name!=twake-academy-oauth2-proxy' -f - <<<"$manifestes"
	k rollout status deployment/twake-academy-public --timeout=300s
	k rollout status deployment/twake-academy-interne --timeout=300s
	k rollout status deployment/twake-academy-mcp --timeout=300s
	# Phase 2 : l'ensemble, oauth2-proxy compris.
	"$KUBECTL" apply -f - <<<"$manifestes"
	# oauth2-proxy attend son client OIDC (twake-academy/oauth2 dans OpenBao).
	if k get secret twake-academy-oauth2 -o jsonpath='{.data.client-id}' 2>/dev/null | grep -q .; then
		k rollout restart deployment/twake-academy-oauth2-proxy
		k rollout status deployment/twake-academy-oauth2-proxy --timeout=300s
	else
		echo "Version interne en attente : client OIDC absent de twake-academy/oauth2 (OpenBao)." >&2
	fi
	# Les images sont dans Harbor : seules les deux dernières de chaque dépôt (public, interne, mcp) restent sur la machine (142 images
	# accumulées avaient rempli le disque d'athena le 2026-11-28). docker images liste les plus récentes d'abord.
	for depot in $(docker_ images --format '{{.Repository}}' | grep -F "$REGISTRY/twake-academy-" | sort -u); do
		docker_ images --format '{{.Repository}}:{{.Tag}}' "$depot" | tail -n +3 | while read -r image; do
			docker_ rmi "$image" >/dev/null || true
		done
	done
	echo "Publié : $PUBLIC_SITE_URL, $INTERNAL_SITE_URL et $PUBLIC_SITE_URL/mcp ($tag)"
}

case "${1:-publier}" in
	secrets) secrets ;;
	comptes) shift; comptes "$@" ;;
	publier) publier ;;
	*) echo "Usage : $0 [secrets|comptes|publier]" >&2; exit 1 ;;
esac
