# syntax=docker/dockerfile:1
# Image nginx servant une version du site (publique ou interne).
#
#   docker build -f deploy/Dockerfile --build-arg KB_AUDIENCE=public -t twake-academy:public .
#   docker build -f deploy/Dockerfile --build-arg KB_AUDIENCE=interne -t twake-academy:interne .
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

# --- Serveur ------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.30.6-alpine
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /out/conf.d/ /etc/nginx/conf.d/
COPY deploy/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /out/snippets/ /etc/nginx/snippets/
COPY --from=build /out/site/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/_sante || exit 1
