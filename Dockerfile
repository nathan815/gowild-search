FROM mcr.microsoft.com/playwright:v1.52.0-jammy

WORKDIR /app

# Install dependencies first (layer cache)
COPY package*.json ./
RUN npm ci --omit=dev

# Playwright browsers are already installed in the base image
# but we need to ensure chromium is available
RUN npx playwright install chromium --with-deps

COPY . .

RUN npm run build

# Persist SQLite database across deploys
VOLUME /app/data

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node_modules/.bin/next", "start", "-p", "3000"]
