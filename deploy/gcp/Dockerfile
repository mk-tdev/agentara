FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit && npm cache clean --force
COPY server server
COPY src src
COPY assets assets
COPY dist dist
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4174
USER 28999:28999
CMD ["node","--env-file=/run/valley.env","server/index.mjs","--society"]
