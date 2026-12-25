FROM node:24-alpine
WORKDIR /gateway
COPY gateway.mjs welcome.html agentara-icon.png ./
USER node
CMD ["node", "gateway.mjs"]
