# syntax=docker/dockerfile:1

FROM node:24-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./

# ---- Desenvolvimento: servidor Vite com hot reload ----
FROM base AS dev
RUN npm ci
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# ---- Build dos arquivos estáticos ----
FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

# ---- Produção: Nginx servindo o dist e fazendo proxy de /api ----
FROM nginx:1.28-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
