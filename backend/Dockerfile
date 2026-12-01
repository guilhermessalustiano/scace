# syntax=docker/dockerfile:1

# ---- Base: Node + OpenSSL (exigido pelos engines do Prisma) ----
FROM node:24-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---- Desenvolvimento: todas as dependências, nodemon ----
FROM base AS dev
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
EXPOSE 3001
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
CMD ["npm", "run", "dev"]

# ---- Produção: apenas dependências de runtime ----
FROM base AS prod
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY . .
RUN npx prisma generate
USER node
EXPOSE 3001
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
CMD ["node", "src/index.js"]
