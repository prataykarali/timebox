# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder
WORKDIR /app

COPY cli/package.json cli/package-lock.json ./
RUN npm ci

COPY cli/tsconfig.json cli/tsconfig.build.json ./
COPY cli/src ./src
RUN npm run build

FROM node:22-alpine
WORKDIR /app

ENV NODE_ENV=production

# timebox-mcp has zero runtime npm dependencies; package.json is required for ESM ("type": "module").
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/dist ./dist

USER node

ENTRYPOINT ["node", "dist/bin.js"]
