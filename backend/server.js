require('dotenv').config();

const express = require('express');
const path = require('path');
const { connectDB, getDbState } = require('./config/db');
const { getAiConfig, getJwtConfig, getTmdbConfig } = require('./config/env');
const authRoutes = require('./routes/auth');
const moviesRoutes = require('./routes/movies');
const watchlistRoutes = require('./routes/watchlist');
const reviewsRoutes = require('./routes/reviews');
const recommendationsRoutes = require('./routes/recommendations');
const aiRoutes = require('./routes/ai');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = Number(process.env.PORT) || 10000;
const frontendPath = path.join(__dirname, '..', 'frontend');

// Core middleware is kept minimal so the server can boot even when services fail.
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Required health endpoints stay available no matter what.
app.get('/', (req, res) => {
  res.status(200).json({ status: 'online' });
});

app.get('/health', (req, res) => {
  const dbState = getDbState();
  const tmdbConfig = getTmdbConfig();
  const jwtConfig = getJwtConfig();
  const aiConfig = getAiConfig();

  res.status(200).json({
    status: 'healthy',
    database: dbState.connected ? 'connected' : 'fallback',
    databaseDetails: {
      connected: dbState.connected,
      configured: dbState.configured,
      source: dbState.uriSource,
      lastError: dbState.lastError,
    },
    services: {
      tmdb: {
        configured: tmdbConfig.configured,
        source: tmdbConfig.source,
        mode: tmdbConfig.configured ? 'live' : 'fallback',
      },
      jwt: {
        configured: jwtConfig.configured,
        source: jwtConfig.source,
        mode: jwtConfig.configured ? 'custom-secret' : 'fallback-secret',
      },
      ai: {
        configured: aiConfig.configured,
        source: aiConfig.source,
        mode: aiConfig.configured ? 'live' : 'fallback',
      },
    },
    timestamp: new Date().toISOString(),
  });
});

// The frontend is served under /app so the root health check can remain pure JSON.
app.use('/app', express.static(frontendPath));
app.get('/app', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// API routes are mounted after health checks for fast diagnostics.
app.use('/api/auth', authRoutes);
app.use('/api/movies', moviesRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/recommendations', recommendationsRoutes);
app.use('/api/ai', aiRoutes);

// Unknown routes still return JSON so clients never see a raw server crash.
app.use(notFoundHandler);

// Global error handling is the final safety net for every request.
app.use(errorHandler);

// Process-level handlers log failures instead of taking the server down abruptly.
process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error && error.message ? error.message : error);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error && error.message ? error.message : error);
});

// Database startup is intentionally non-blocking, so the app boots in fallback mode if needed.
connectDB();

app.listen(PORT, '0.0.0.0', () => console.log('Server running'));
