# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund

COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

# Stage 2: Production Node.js + Express runtime
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --no-audit --no-fund || npm install --omit=dev --no-audit --no-fund

COPY server ./server
COPY --from=builder /app/dist ./dist

# Simulated data store lives on the container filesystem (reset via POST /api/reset);
# mount a Cloud Run volume at /app/server/data to persist changes across restarts.
ENV MEDSTOCK_STORE_PATH=/app/server/data/store.json

EXPOSE 8080
CMD ["node", "server/index.js"]

