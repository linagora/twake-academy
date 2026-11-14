#!/usr/bin/env bash
# Publie l'aperçu de démonstration avec l'image de production (deploy/Dockerfile :
# test de fuite, CSP, nginx non root). Athena sert l'image sur son IP Tailscale,
# Hermes fait le reverse proxy TLS.
#
#   scripts/deploy-preview.sh            version publique  → https://twake-academy.maudet.cloud
#   scripts/deploy-preview.sh interne    version interne   → https://twake-academy-interne.maudet.cloud
#                                        (protégée par Authelia sur Hermes)
set -euo pipefail

cd "$(dirname "$0")/.."

export KB_AUDIENCE="${1:-public}"
export PUBLIC_SITE_URL="${PUBLIC_SITE_URL:-https://twake-academy.maudet.cloud}"
export INTERNAL_SITE_URL="${INTERNAL_SITE_URL:-https://twake-academy-interne.maudet.cloud}"
export KB_BIND="${KB_BIND:-100.64.110.85}"
case "$KB_AUDIENCE" in
	public) export KB_PORT="${KB_PORT:-8140}" ;;
	interne)
		export KB_PORT="${KB_PORT:-8141}"
		# Seules les requêtes relayées par Hermes (Authelia) portent le secret attendu.
		export KB_ACCESS_CONF="${KB_ACCESS_CONF:-$HOME/deploy/twake-academy/access-interne.conf}"
		if [ ! -r "$KB_ACCESS_CONF" ]; then
			echo "Fichier d'accès introuvable : $KB_ACCESS_CONF (modèle : deploy/preview/access-interne.conf.example)" >&2
			exit 1
		fi
		;;
	*) echo "Usage : $0 [public|interne]" >&2; exit 1 ;;
esac

compose() {
	sudo --preserve-env=KB_AUDIENCE,PUBLIC_SITE_URL,INTERNAL_SITE_URL,KB_BIND,KB_PORT,KB_ACCESS_CONF \
		docker compose -p "twake-academy-preview-$KB_AUDIENCE" -f deploy/docker-compose.preview.yml "$@"
}

# Le build de l'image échoue si check:leaks (version publique) ou check:links échoue.
compose build
compose up -d

url="$PUBLIC_SITE_URL"
[ "$KB_AUDIENCE" = interne ] && url="$INTERNAL_SITE_URL"
echo "Publié : $url ($KB_AUDIENCE, $(git rev-parse --short HEAD))"
