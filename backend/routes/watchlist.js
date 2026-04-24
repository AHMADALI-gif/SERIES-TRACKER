const crypto = require('crypto');
const express = require('express');
const auth = require('../middleware/auth');
const { getCollection, isDbConnected, memoryStore } = require('../config/db');
const safeAsync = require('../utils/safeAsync');

const router = express.Router();

function normalizeWatchlistItem(item) {
  return {
    id: String((item && (item.id || item._id)) || ''),
    userId: String((item && item.userId) || ''),
    movieId: String((item && item.movieId) || ''),
    title: (item && item.title) || 'Untitled',
    overview: (item && item.overview) || 'No description available.',
    posterPath: (item && item.posterPath) || '',
    releaseDate: (item && item.releaseDate) || 'Unknown release date',
    voteAverage: Number((item && item.voteAverage) || 0),
    mediaType: (item && item.mediaType) || '',
    typeLabel: (item && item.typeLabel) || 'Title',
    trailerUrl: (item && item.trailerUrl) || '',
    createdAt: (item && item.createdAt) || new Date().toISOString(),
  };
}

function buildWatchlistPayload(body, userId) {
  return {
    id: crypto.randomUUID(),
    userId,
    movieId: String((body && (body.movieId || body.id)) || '').trim(),
    title: String((body && body.title) || 'Untitled').trim() || 'Untitled',
    overview:
      String((body && body.overview) || 'No description available.').trim() ||
      'No description available.',
    posterPath: String((body && body.posterPath) || '').trim(),
    releaseDate: String((body && body.releaseDate) || 'Unknown release date').trim(),
    voteAverage: Number((body && body.voteAverage) || 0),
    mediaType: String((body && body.mediaType) || '').trim(),
    typeLabel: String((body && body.typeLabel) || 'Title').trim() || 'Title',
    trailerUrl: String((body && body.trailerUrl) || '').trim(),
    createdAt: new Date().toISOString(),
  };
}

async function getWatchlist(userId) {
  const watchlistCollection = getCollection('watchlists');

  if (isDbConnected() && watchlistCollection) {
    try {
      const items = await watchlistCollection
        .find({ userId })
        .sort({ createdAt: -1 })
        .toArray();

      return {
        items: items.map(normalizeWatchlistItem),
        mode: 'database',
      };
    } catch (error) {
      console.log('Watchlist lookup failed in database, falling back to memory');
    }
  }

  const items = memoryStore.watchlist
    .filter((item) => item.userId === userId)
    .sort((firstItem, secondItem) => secondItem.createdAt.localeCompare(firstItem.createdAt))
    .map(normalizeWatchlistItem);

  return {
    items,
    mode: 'memory',
  };
}

async function addToWatchlist(userId, body) {
  const payload = buildWatchlistPayload(body, userId);

  if (!payload.movieId) {
    return {
      created: false,
      item: null,
      mode: 'memory',
      message: 'Movie id is required',
    };
  }

  const watchlistCollection = getCollection('watchlists');

  if (isDbConnected() && watchlistCollection) {
    try {
      const existingItem = await watchlistCollection.findOne({
        userId,
        movieId: payload.movieId,
      });

      if (existingItem) {
        return {
          created: false,
          item: normalizeWatchlistItem(existingItem),
          mode: 'database',
          message: 'Movie already exists in watchlist',
        };
      }

      await watchlistCollection.insertOne(payload);

      return {
        created: true,
        item: normalizeWatchlistItem(payload),
        mode: 'database',
        message: 'Movie added to watchlist',
      };
    } catch (error) {
      console.log('Watchlist save failed in database, falling back to memory');
    }
  }

  const memoryItem = memoryStore.watchlist.find(
    (item) => item.userId === userId && item.movieId === payload.movieId
  );

  if (memoryItem) {
    return {
      created: false,
      item: normalizeWatchlistItem(memoryItem),
      mode: 'memory',
      message: 'Movie already exists in watchlist',
    };
  }

  memoryStore.watchlist.push(payload);

  return {
    created: true,
    item: normalizeWatchlistItem(payload),
    mode: 'memory',
    message: 'Movie added to watchlist',
  };
}

async function removeFromWatchlist(userId, movieId) {
  const safeMovieId = String(movieId || '').trim();
  const watchlistCollection = getCollection('watchlists');

  if (!safeMovieId) {
    return {
      removed: false,
      mode: 'memory',
      message: 'Movie id is required',
    };
  }

  if (isDbConnected() && watchlistCollection) {
    try {
      const deletionResult = await watchlistCollection.deleteOne({
        userId,
        movieId: safeMovieId,
      });

      return {
        removed: deletionResult.deletedCount > 0,
        mode: 'database',
        message:
          deletionResult.deletedCount > 0
            ? 'Movie removed from watchlist'
            : 'Movie not found in watchlist',
      };
    } catch (error) {
      console.log('Watchlist deletion failed in database, falling back to memory');
    }
  }

  const previousLength = memoryStore.watchlist.length;
  memoryStore.watchlist = memoryStore.watchlist.filter(
    (item) => !(item.userId === userId && item.movieId === safeMovieId)
  );

  return {
    removed: memoryStore.watchlist.length < previousLength,
    mode: 'memory',
    message:
      memoryStore.watchlist.length < previousLength
        ? 'Movie removed from watchlist'
        : 'Movie not found in watchlist',
  };
}

router.get(
  '/',
  auth,
  safeAsync(async (req, res, next) => {
    try {
      const response = await getWatchlist((req.user && req.user.id) || '');
      return res.status(200).json(response);
    } catch (error) {
      return next(error);
    }
  })
);

router.post(
  '/',
  auth,
  safeAsync(async (req, res, next) => {
    try {
      const response = await addToWatchlist((req.user && req.user.id) || '', req.body || {});
      const statusCode = response.created ? 201 : response.item ? 200 : 400;
      return res.status(statusCode).json(response);
    } catch (error) {
      return next(error);
    }
  })
);

router.delete(
  '/:movieId',
  auth,
  safeAsync(async (req, res, next) => {
    try {
      const response = await removeFromWatchlist(
        (req.user && req.user.id) || '',
        req.params && req.params.movieId
      );
      return res.status(200).json(response);
    } catch (error) {
      return next(error);
    }
  })
);

module.exports = router;
