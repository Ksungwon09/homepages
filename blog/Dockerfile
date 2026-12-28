FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV UPLOAD_DIR=/app/uploads

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev

COPY server ./server
COPY public ./public

RUN mkdir -p /app/uploads && chown -R node:node /app/uploads

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

USER node

CMD ["node", "server/index.js"]
