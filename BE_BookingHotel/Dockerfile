FROM node:24-alpine

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

RUN mkdir -p /app/uploads/rooms && chown -R node:node /app/uploads

EXPOSE 5000

USER node

CMD ["node", "src/server.js"]
