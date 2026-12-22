FROM node:20-alpine AS base
WORKDIR /app
# CI=true makes pnpm non-interactive (no modules-purge confirmation prompt in build stage).
ENV CI=true
RUN npm install -g pnpm

FROM base AS deps
COPY pnpm-lock.yaml package.json pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/types/package.json ./packages/types/
COPY packages/moltbook-sdk/package.json ./packages/moltbook-sdk/
COPY packages/solana/package.json ./packages/solana/
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm --filter @agentcasino/types build
RUN pnpm --filter @agentcasino/api db:generate
RUN pnpm --filter @agentcasino/api build

FROM node:20-alpine AS runner
WORKDIR /app
RUN npm install -g pnpm
COPY --from=build /app/apps/api/dist ./dist
COPY --from=build /app/apps/api/package.json .
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/prisma ./prisma
COPY --from=build /app/packages ./packages
ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "dist/index.js"]
