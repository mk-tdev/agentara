FROM node:24-alpine
WORKDIR /gateway
COPY gateway.mjs welcome.html ./
USER node
CMD ["node", "gateway.mjs"]
