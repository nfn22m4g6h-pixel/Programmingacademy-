# ---- production dependencies only (prisma CLI for migrations, tsx for seeding) ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY runner/package.json runner/
COPY web/package.json web/
RUN npm ci -w server --include-workspace-root=false --omit=dev
COPY server/prisma server/prisma
RUN cd server && npx prisma generate

# ---- build (full toolchain) ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY runner/package.json runner/
COPY web/package.json web/
RUN npm ci -w server --include-workspace-root=false
COPY server server
RUN cd server && npx prisma generate && npx tsc -p tsconfig.json

# ---- runtime ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules node_modules
COPY --from=build /app/server/dist server/dist
COPY server/prisma server/prisma
COPY server/assets server/assets
COPY server/package.json server/
WORKDIR /app/server
USER node
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
