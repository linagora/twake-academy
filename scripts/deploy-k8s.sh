#!/usr/bin/env bash
# Publie Twake Academy sur le cluster Kubernetes (namespace twake-academy, Scaleway) :
#   version publique → https://twake-academy.twake.app
#   version interne  → https://twake-academy-interne.twake.app (oauth2-proxy + Twake IAM)
#
#   scripts/deploy-k8s.sh secrets   crée ou met à jour les secrets du namespace (registre, OIDC)
#   scripts/deploy-k8s.sh           construit les deux images (test de fuite compris), les pousse
#                                   dans le registre Harbor, puis applique deploy/k8s
#
# Configuration hors du dépôt, dans ~/.config/twake-academy-deploy/ (dossier 700, fichiers 600) :
#   kubeconfig          accès au namespace (défaut : ~/.kube/twake-academy.yaml)
#   registry            dépôt d'images, ex. harbor.example.org/twake-academy
#   registry-username   compte robot Harbor (push et pull)
#   registry-password
#   oidc-issuer-url     émetteur Twake IAM
#   oidc-client-id
#   oidc-client-secret
#   oidc-email-domains  domaine(s) des adresses autorisées, ex. linagora.com
#   cookie-secret       créé au premier « secrets » s'il manque
set -euo pipefail

cd "$(dirname "$0")/.."

CONF="${KB_DEPLOY_CONF:-$HOME/.config/twake-academy-deploy}"
export KUBECONFIG="${KUBECONFIG:-$HOME/.kube/twake-academy.yaml}"
[ -r "$CONF/kubeconfig" ] && export KUBECONFIG="$CONF/kubeconfig"
KUBECTL="${KUBECTL:-$(command -v kubectl || echo "$HOME/bin/kubectl")}"
PUBLIC_SITE_URL=https://twake-academy.twake.app
INTERNAL_SITE_URL=https://twake-academy-interne.twake.app

lire() {
	if [ ! -s "$CONF/$1" ]; then echo "Fichier manquant ou vide : $CONF/$1" >&2; exit 1; fi
	tr -d '\n' < "$CONF/$1"
}
k() { "$KUBECTL" -n twake-academy "$@"; }

secrets() {
	local tmp registre
	tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' RETURN
	registre="$(lire registry)"
	# Identifiants du registre : fichier .dockerconfigjson, jamais sur la ligne de commande.
	REG_HOST="${registre%%/*}" REG_USER="$(lire registry-username)" REG_PASS="$(lire registry-password)" \
		node -e 'const { REG_HOST: h, REG_USER: u, REG_PASS: p } = process.env;
			process.stdout.write(JSON.stringify({ auths: { [h]: { auth: Buffer.from(`${u}:${p}`).toString("base64") } } }));' \
		> "$tmp/.dockerconfigjson"
	k create secret generic twake-academy-registry --type=kubernetes.io/dockerconfigjson \
		--from-file=.dockerconfigjson="$tmp/.dockerconfigjson" --dry-run=client -o yaml | k apply -f -

	if [ ! -s "$CONF/cookie-secret" ]; then
		(umask 077; openssl rand -base64 32 | tr -- '+/' '-_' | tr -d '\n' > "$CONF/cookie-secret")
	fi
	for f in oidc-issuer-url oidc-client-id oidc-client-secret oidc-email-domains cookie-secret; do lire "$f" > "$tmp/$f"; done
	k create secret generic twake-academy-oauth2 \
		--from-file=issuer-url="$tmp/oidc-issuer-url" --from-file=client-id="$tmp/oidc-client-id" \
		--from-file=client-secret="$tmp/oidc-client-secret" --from-file=email-domains="$tmp/oidc-email-domains" \
		--from-file=cookie-secret="$tmp/cookie-secret" --dry-run=client -o yaml | k apply -f -
	# oauth2-proxy relit ses variables au démarrage.
	k rollout restart deployment/twake-academy-oauth2-proxy 2>/dev/null || true
}

publier() {
	local registre tag tmp audience
	if [ -n "$(git status --porcelain)" ]; then
		echo "Arbre de travail modifié : faire un commit avant de publier (le tag d'image est le commit)." >&2
		exit 1
	fi
	registre="$(lire registry)"
	tag="$(git rev-parse --short=12 HEAD)"
	docker_() { sudo docker --config "$CONF/docker" "$@"; }
	lire registry-password | docker_ login "${registre%%/*}" --username "$(lire registry-username)" --password-stdin >/dev/null

	# Le build de l'image publique échoue si check:leaks ou check:links échoue.
	for audience in public interne; do
		docker_ build -f deploy/Dockerfile \
			--build-arg KB_AUDIENCE="$audience" \
			--build-arg PUBLIC_SITE_URL="$PUBLIC_SITE_URL" \
			--build-arg INTERNAL_SITE_URL="$INTERNAL_SITE_URL" \
			-t "$registre/twake-academy-$audience:$tag" .
		docker_ push "$registre/twake-academy-$audience:$tag"
	done

	# Calque temporaire : deploy/k8s avec les images de ce commit.
	tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' RETURN
	cat > "$tmp/kustomization.yaml" <<-EOF
		apiVersion: kustomize.config.k8s.io/v1beta1
		kind: Kustomization
		resources: [$PWD/deploy/k8s]
		images:
		  - { name: twake-academy-public, newName: $registre/twake-academy-public, newTag: "$tag" }
		  - { name: twake-academy-interne, newName: $registre/twake-academy-interne, newTag: "$tag" }
	EOF
	"$KUBECTL" apply -k "$tmp"
	for d in twake-academy-public twake-academy-interne twake-academy-oauth2-proxy; do
		k rollout status "deployment/$d" --timeout=300s
	done
	echo "Publié : $PUBLIC_SITE_URL et $INTERNAL_SITE_URL ($tag)"
}

case "${1:-publier}" in
	secrets) secrets ;;
	publier) publier ;;
	*) echo "Usage : $0 [secrets|publier]" >&2; exit 1 ;;
esac
