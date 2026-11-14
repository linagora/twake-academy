#!/usr/bin/env bash
# Publie la version PUBLIQUE sur l'aperçu https://twake-academy.maudet.cloud
# avec l'image de production (deploy/Dockerfile : test de fuite, CSP, nginx non root).
# Athena sert l'image sur son IP Tailscale ; Hermes fait le reverse proxy TLS.
# La version interne n'est jamais publiée ici : elle exige le SSO (deploy/docker-compose.interne.yml).
set -euo pipefail

cd "$(dirname "$0")/.."

export PUBLIC_SITE_URL="${PUBLIC_SITE_URL:-https://twake-academy.maudet.cloud}"
export KB_BIND="${KB_BIND:-100.64.110.85}"
export KB_PORT="${KB_PORT:-8140}"
export KB_IMAGE="${KB_IMAGE:-twake-academy:preview}"

compose() {
	sudo --preserve-env=PUBLIC_SITE_URL,KB_BIND,KB_PORT,KB_IMAGE \
		docker compose -p twake-academy-preview -f deploy/docker-compose.public.yml "$@"
}

# Le build de l'image échoue si check:leaks ou check:links échoue.
compose build
compose up -d

echo "Publié : $PUBLIC_SITE_URL ($(git rev-parse --short HEAD))"
