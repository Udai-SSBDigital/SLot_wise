FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS tools
COPY package*.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY prisma ./prisma
COPY prisma7.config.js ./
RUN npx prisma generate
COPY --chown=node:node . .
USER node

FROM base AS runtime
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev --omit=optional --no-audit --no-fund
COPY --from=tools /app/node_modules/.prisma ./node_modules/.prisma
COPY --chown=node:node . .
USER node
EXPOSE 3000
CMD ["sh", "-c", "if [ \"$SEED_DEMO\" = true ]; then npm run db:seed || exit 1; fi && exec node src/server.js"]
