# syntax=docker/dockerfile:1
# Image nginx servant une version du site (publique ou interne).
#
#   docker build -f deploy/Dockerfile --build-arg KB_AUDIENCE=public -t twake-academy:public .
#   docker build -f deploy/Dockerfile --build-arg KB_AUDIENCE=interne -t twake-academy:interne .
#
# Cible mcp : serveur MCP de recherche dans le contenu public (voir mcp/README.md).
#
# Contexte de build : la racine du dépôt (avec .git, pour les dates « Mis à jour le »).

# --- Construction du site -----------------------------------------------------
FROM node:24.22.1-alpine AS build
RUN apk add --no-cache git
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN git config --global --add safe.directory /app

ARG KB_AUDIENCE=public
ARG PUBLIC_SITE_URL
ARG INTERNAL_SITE_URL
ARG EDIT_LINK_BASE_URL
ENV KB_AUDIENCE=${KB_AUDIENCE} \
    PUBLIC_SITE_URL=${PUBLIC_SITE_URL} \
    INTERNAL_SITE_URL=${INTERNAL_SITE_URL} \
    EDIT_LINK_BASE_URL=${EDIT_LINK_BASE_URL} \
    ASTRO_TELEMETRY_DISABLED=1

# Construit la version demandée. La version publique ne sort pas si le test de fuite échoue.
RUN case "$KB_AUDIENCE" in \
      public) npm run build:public && node scripts/check-leaks.mjs dist/public public ;; \
      interne) npm run build:interne && node scripts/check-leaks.mjs dist/interne interne \
        && CLIENTS_SITE_URL="$INTERNAL_SITE_URL" npm run build:clients \
        && node scripts/check-leaks.mjs --clients && node scripts/check-links.mjs --clients ;; \
      *) echo "KB_AUDIENCE inconnu : $KB_AUDIENCE" >&2; exit 1 ;; \
    esac \
 && node scripts/check-links.mjs "dist/$KB_AUDIENCE"

# Configuration nginx propre à cette version : espaces clients (interne), CSP (empreintes des scripts), indexation.
RUN mkdir -p /out/snippets /out/conf.d \
 && if [ "$KB_AUDIENCE" = "interne" ]; then \
      for d in dist/clients/*/; do n="$(basename "$d")"; \
        if [ -e "dist/interne/$n" ]; then echo "Collision entre la version interne et l'espace $n" >&2; exit 1; fi; \
        cp -r "$d" "dist/interne/$n" || exit 1; done \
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

# --- Serveur MCP (cible mcp) ---------------------------------------------------
#   docker build -f deploy/Dockerfile --build-arg KB_AUDIENCE=public --target mcp -t twake-academy:mcp .
# Même build public que l'image publique (cache partagé) : l'index suit le site.

# Index texte tiré du build public, puis test de fuite de l'index (scripts/check-leaks.mjs, témoin compris).
FROM build AS mcp-index
RUN if [ "$KB_AUDIENCE" != public ]; then echo "L'index MCP ne se construit que sur le build public (KB_AUDIENCE=$KB_AUDIENCE)" >&2; exit 1; fi \
 && node mcp/scripts/construire-index.mjs /out/site /out/mcp \
 && node mcp/scripts/check-index.mjs /out/mcp /out/site

# Dépendances, modèle d'embeddings à la révision épinglée (empreintes vérifiées), tests, vecteurs.
# Debian : onnxruntime-node ne fournit pas de binaires pour musl (Alpine).
FROM node:24.22.1-trixie-slim AS mcp-build
WORKDIR /mcp
COPY mcp/package.json mcp/package-lock.json ./
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY mcp/src ./src
COPY mcp/scripts ./scripts
COPY mcp/test ./test
RUN node scripts/telecharger-modele.mjs /modeles
COPY --from=mcp-index /out/mcp /donnees
RUN npm test \
 && MCP_THREADS=2 node scripts/vectoriser.mjs /donnees /modeles \
 && npm prune --omit=dev --ignore-scripts \
 && rm -rf node_modules/onnxruntime-web \
      node_modules/onnxruntime-node/bin/napi-v6/darwin node_modules/onnxruntime-node/bin/napi-v6/win32 \
      node_modules/onnxruntime-node/bin/napi-v6/linux/*/libonnxruntime_providers_cuda.so \
      node_modules/onnxruntime-node/bin/napi-v6/linux/*/libonnxruntime_providers_tensorrt.so \
 && case "$(uname -m)" in \
      x86_64) rm -rf node_modules/onnxruntime-node/bin/napi-v6/linux/arm64 ;; \
      aarch64) rm -rf node_modules/onnxruntime-node/bin/napi-v6/linux/x64 ;; \
    esac

FROM node:24.22.1-trixie-slim AS mcp
ENV NODE_ENV=production \
    PORT=8080 \
    MCP_DONNEES=/app/donnees \
    MCP_MODELES=/app/modeles \
    MCP_THREADS=1
WORKDIR /app
COPY --from=mcp-build /mcp/package.json ./
COPY --from=mcp-build /mcp/node_modules ./node_modules
COPY --from=mcp-build /mcp/src ./src
COPY --from=mcp-build /modeles ./modeles
COPY --from=mcp-build /donnees ./donnees
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8080/_sante').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "src/serveur.mjs"]

# --- Serveur ------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.30.6-alpine
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /out/conf.d/ /etc/nginx/conf.d/
COPY deploy/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /out/snippets/ /etc/nginx/snippets/
COPY --from=build /out/site/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/_sante || exit 1
