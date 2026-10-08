# Construit le site SSR et le backoffice.
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Site public : serveur Node du rendu SSR
FROM node:24-alpine AS site
WORKDIR /app
COPY --from=build /src/dist/site ./dist/site
COPY --from=build /src/node_modules ./node_modules
USER node
ENV PORT=4000
EXPOSE 4000
CMD ["node", "dist/site/server/server.mjs"]

# Proxy : Caddy + fichiers statiques du backoffice
FROM caddy:2 AS proxy
COPY --from=build /src/dist/admin/browser /srv/admin
