# The build runs on the builder's own platform: its output (static files) is the same for
# every target platform, so a multi-platform release build needs no emulation here.
FROM --platform=$BUILDPLATFORM node:24-alpine AS base
WORKDIR /app

FROM base AS deps
# npm ci installs exactly package-lock.json (make lock regenerates it) and checks each hash.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM deps AS build
COPY . .
RUN npm run build

# The official nginx image, made to run as its own user (uid 101), not root: it
# listens on 8080 (compose publishes it on the host's port 80) and keeps its pid
# and temporary files in /tmp. The same changes nginxinc/nginx-unprivileged
# makes, done here because that image lags the official one on nginx fixes.
FROM nginx:1.30-alpine AS prod
# Alpine security updates the base image hasn't picked up yet (make scan <env>
# and the release's Trivy step fail on a fixable CRITICAL).
RUN apk upgrade --no-cache \
    && sed -i '/^user /d' /etc/nginx/nginx.conf \
    && sed -i 's,^pid .*,pid /tmp/nginx.pid;,' /etc/nginx/nginx.conf \
    && sed -i '/^http {/a \    client_body_temp_path /tmp/client_temp;\n    proxy_temp_path /tmp/proxy_temp;\n    fastcgi_temp_path /tmp/fastcgi_temp;\n    uwsgi_temp_path /tmp/uwsgi_temp;\n    scgi_temp_path /tmp/scgi_temp;' /etc/nginx/nginx.conf \
    && chown -R 101:0 /var/cache/nginx /etc/nginx \
    && chmod -R g+w /var/cache/nginx /etc/nginx
USER 101
COPY --from=build /app/dist /usr/share/nginx/html
# Rendered at start into /etc/nginx/conf.d/default.conf (see the template's header).
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
# Empty unless .env.<env> sets it; must be defined for the template to render.
ENV EXTRA_SERVER_NAMES=""
EXPOSE 8080
