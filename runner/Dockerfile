# The runner talks to a Docker daemon to start throw-away sandbox containers.
# Run it on a SEPARATE host/VM from the API and database for production scale (see docs/DEPLOYMENT.md).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY runner/package.json runner/
COPY web/package.json web/
RUN npm ci -w runner --include-workspace-root=false --omit=dev

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY runner/package.json runner/
COPY web/package.json web/
RUN npm ci -w runner --include-workspace-root=false
COPY runner runner
RUN cd runner && npx tsc -p tsconfig.json

FROM node:22-alpine
COPY --from=docker:27-cli /usr/local/bin/docker /usr/local/bin/docker
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules node_modules
COPY --from=build /app/runner/dist runner/dist
COPY runner/package.json runner/
WORKDIR /app/runner
EXPOSE 4100
CMD ["node", "dist/index.js"]
