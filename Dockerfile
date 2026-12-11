# syntax=docker/dockerfile:1

# ---- deps: full dependency tree (also used by the one-off migrate job) ----
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --ignore-scripts && npx prisma generate

# ---- build: compile TypeScript ----
FROM deps AS build
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npx prisma generate && npm run build

# ---- prod-deps: runtime dependencies only ----
FROM deps AS prod-deps
RUN npm prune --omit=dev

# ---- runtime: compiled JS + runtime deps, no toolchain, non-root ----
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -qO- --header='content-type: application/json' \
      --post-data='{"query":"{ ping }"}' http://127.0.0.1:3000/graphql || exit 1
CMD ["node", "dist/main.js"]
