FROM node:26-alpine AS dependencies

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:26-alpine AS builder

WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN CLICKHOUSE_URL=http://127.0.0.1:8123 \
    CLICKHOUSE_USER=traceforge \
    CLICKHOUSE_PASSWORD=build-only \
    npm run build

FROM node:26-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3001
CMD ["node", "server.js"]
