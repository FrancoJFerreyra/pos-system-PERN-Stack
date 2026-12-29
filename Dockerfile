# Production image of the whole app: the API also serves the built web app.

FROM node:22-alpine AS web
WORKDIR /app
COPY frontend/package.json frontend/yarn.lock ./
RUN yarn install --frozen-lockfile
COPY frontend ./
# Vite writes these into the bundle. No VITE_API_URL: the API is same-origin.
ARG VITE_STRIPE_PUBLISHABLE_KEY=""
RUN VITE_STRIPE_PUBLISHABLE_KEY="$VITE_STRIPE_PUBLISHABLE_KEY" yarn build

FROM node:22-alpine AS api
WORKDIR /app
COPY backend/package.json backend/yarn.lock ./
RUN yarn install --frozen-lockfile
COPY backend ./
RUN yarn build

FROM node:22-alpine
# As PID 1, node would not be stopped by the signals it does not handle.
RUN apk add --no-cache tini
WORKDIR /app
ENV NODE_ENV=production PORT=3000 WEB_DIST_DIR=/app/web
COPY backend/package.json backend/yarn.lock ./
RUN yarn install --frozen-lockfile --production && yarn cache clean
COPY backend/prisma7.config.ts ./
COPY backend/prisma ./prisma
COPY --from=api /app/dist ./dist
COPY --from=web /app/dist ./web
USER node
EXPOSE 3000
ENTRYPOINT ["/sbin/tini", "--"]
# Migrations need a direct connection, so a pooled DATABASE_URL (Neon) comes
# with DIRECT_DATABASE_URL. A failed migration stops the start.
CMD ["sh", "-c", "DATABASE_URL=\"${DIRECT_DATABASE_URL:-$DATABASE_URL}\" node_modules/.bin/prisma migrate deploy && exec node dist/index.js"]
