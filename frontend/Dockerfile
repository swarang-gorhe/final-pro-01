# Build stage
FROM node:18-alpine as builder

WORKDIR /app

# Copy package files
COPY package.json package-lock.json* bun.lockb* ./

# Install dependencies
RUN npm ci || npm install

# Copy source
COPY . .

# Build
RUN npm run build

# Runtime stage
FROM node:18-alpine

WORKDIR /app

# Copy entire app directory from builder (includes node_modules and source)
COPY --from=builder /app /app

EXPOSE 5173

# Run in dev mode with HMR
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
