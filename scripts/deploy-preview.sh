#!/usr/bin/env bash
# Publie la version PUBLIQUE sur l'aperçu https://twake-academy.maudet.cloud
# (Athena sert les fichiers, Hermes fait le reverse proxy TLS via Tailscale).
# La version interne n'est jamais publiée ici : elle exige le SSO (phase 5).
set -euo pipefail

TARGET="${TARGET:-$HOME/apps/twake-academy}"
export PUBLIC_SITE_URL="${PUBLIC_SITE_URL:-https://twake-academy.maudet.cloud}"

cd "$(dirname "$0")/.."

# Construit le build public et bloque la publication en cas de fuite.
npm run check:leaks
node scripts/check-links.mjs dist/public

rsync -a --delete dist/public/ "$TARGET/site/"
sudo docker compose -f "$TARGET/compose.yml" up -d

echo "Publié : $PUBLIC_SITE_URL ($(git rev-parse --short HEAD))"
