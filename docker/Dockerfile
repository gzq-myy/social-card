# KamiCard — TOS 7 Docker application image
# Build context: repository root of gzq-myy/social-card
# Multi-arch: linux/amd64 + linux/arm64 (buildx). Static SPA served by nginx.
# Fonts: LXGW WenKai TTFs are NOT in the repo; they are downloaded from the
# official GitHub Release during image build (scripts/fetch-fonts.mjs,
# SHA256-pinned). Build therefore needs network access to github.com;
# the running container needs no network for fonts.
# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN node scripts/fetch-fonts.mjs
RUN npm run build

FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist /usr/share/nginx/html
RUN mkdir -p /var/log/nginx \
    && chown -R 1000:1000 /var/log/nginx /usr/share/nginx/html
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=10s \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
CMD ["nginx", "-g", "daemon off;"]
