FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src

EXPOSE 3001

# Run database schema push then start the server
CMD ["sh", "-c", "npx prisma db push && npm run dev"]
