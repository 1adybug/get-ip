FROM node:24-alpine AS base

FROM base AS builder

WORKDIR /app

COPY package.json tsconfig.json ./
RUN npm install --package-lock=false

COPY app.ts main.ts ./
RUN npm run build
RUN npm prune --omit=dev

FROM base AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

EXPOSE 8000

CMD ["node", "dist/main.js"]
