FROM node:20-alpine

# Keep the project layout intact because the backend serves ../frontend at runtime.
WORKDIR /app

# Install backend dependencies first for better layer caching on Railway.
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci --omit=dev

# Copy the application source after dependencies are installed.
COPY backend ./backend
COPY frontend ./frontend

ENV NODE_ENV=production

# Railway injects PORT automatically, and server.js already falls back safely.
CMD ["node", "backend/server.js"]
