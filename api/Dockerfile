# Imagen de producción de la API. Railway la usa sola porque detecta este
# Dockerfile (con Root Directory = api). También sirve para probar local:
#   docker build -t entre-hojas-api . && docker run --env-file .env -p 3000:3000 entre-hojas-api

# La imagen va fija por digest, el mismo en las dos etapas. Dependabot propone las nuevas.
FROM node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS build
# El lockfile está en formato pnpm 11; se instala fuera del proyecto porque
# devEngines hace que npm se niegue a correr dentro de él.
RUN cd / && npm install -g pnpm@11.11.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json ./
COPY src ./src
RUN pnpm build && pnpm prune --prod

FROM node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
# Con IMAGE_STORAGE=local la API escribe en /app/uploads: tiene que ser del
# usuario node. Ojo: ese disco se pierde en cada deploy (en producción, R2).
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 3000
# Aplica las migraciones pendientes y después levanta la API. Con una sola
# instancia alcanza; si algún día hay varias, pasar la migración a un paso aparte.
CMD ["sh", "-c", "node dist/db/migrate.js && exec node dist/server.js"]
