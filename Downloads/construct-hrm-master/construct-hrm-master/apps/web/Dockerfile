FROM node:20-alpine AS builder

WORKDIR /app

# Copy root configurations
COPY package*.json ./
COPY tsconfig.json ./

# Copy packages and apps
COPY packages/ ./packages/
COPY apps/web/ ./apps/web/

# Install dependencies
RUN npm install

# Build Web
RUN npm run build -w apps/web

# Production image
FROM nginx:alpine

COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
