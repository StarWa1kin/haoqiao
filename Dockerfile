FROM node:24-bookworm-slim AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY server/analytics.mjs server/auth.mjs server/data.mjs server/db.mjs server/http.mjs server/monitor.mjs server/net.mjs server/seeds.mjs server/web.mjs ./server/
COPY server/lottery.mjs server/notices.mjs ./server/
COPY shared ./shared
COPY public/images/atlas.webp ./public/images/atlas.webp
ENV NEXT_TELEMETRY_DISABLED=1 HOST=0.0.0.0

FROM base AS operations
COPY operations ./operations
RUN npm run operations:build
ENV NODE_ENV=production PORT=3001
EXPOSE 3001
CMD ["npm","run","operations:start"]

FROM base AS portal
COPY next.config.mjs ./
COPY app ./app
COPY public ./public
COPY server/api.mjs server/start.mjs server/worker.mjs ./server/
RUN npm run build
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["npm","start"]
