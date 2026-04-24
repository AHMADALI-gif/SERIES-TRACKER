const crypto = require('crypto');
const express = require('express');
const auth = require('../middleware/auth');
const { getCollection, isDbConnected } = require('../config/db');
const safeAsync = require('../utils/safeAsync');

const router = express.Router();

function sanitizeReview(review) {
  return {
    id: String((review && (review.id || review._id)) || ''),
    movieId: String((review && review.movieId) || ''),
    userId: String((review && review.userId) || ''),
    userName: (review && review.userName) || 'Movie Fan',
    rating: Number((review && review.rating) || 0),
    text: (review && review.text) || '',
    containsSpoiler: Boolean(review && review.containsSpoiler),
    createdAt: (review && review.createdAt) || new Date().toISOString(),
  };
}

function normalizeSpoilerValue(value) {
  return value === true || value === 'true' || value === 'on';
}

async function getMovieReviews(movieId) {
  if (!isDbConnected()) {
    return {
      reviews: [],
      message: 'Reviews unavailable while database is offline',
      xpAwarded: false,
    };
  }

  const reviewsCollection = getCollection('reviews');

  if (!reviewsCollection) {
    return {
      reviews: [],
      message: 'Reviews unavailable while database is offline',
      xpAwarded: false,
    };
  }

  try {
    const reviews = await reviewsCollection
      .find({ movieId })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();

    return {
      reviews: reviews.map(sanitizeReview),
      message: reviews.length ? 'Reviews loaded' : 'No reviews yet',
      xpAwarded: false,
    };
  } catch (error) {
    return {
      reviews: [],
      message: 'Reviews unavailable right now',
      xpAwarded: false,
    };
  }
}

async function saveMovieReview(user, movieId, body) {
  if (!isDbConnected()) {
    return {
      review: null,
      xpAwarded: false,
      message: 'Reviews unavailable while database is offline',
    };
  }

  const reviewsCollection = getCollection('reviews');
  const usersCollection = getCollection('users');

  if (!reviewsCollection || !usersCollection) {
    return {
      review: null,
      xpAwarded: false,
      message: 'Reviews unavailable while database is offline',
    };
  }

  const rating = Number((body && body.rating) || 0);
  const text = String((body && body.text) || '').trim();

  if (!movieId || !text || Number.isNaN(rating) || rating < 1 || rating > 5) {
    return {
      review: null,
      xpAwarded: false,
      message: 'Movie id, rating, and review text are required',
    };
  }

  const review = {
    id: crypto.randomUUID(),
    movieId,
    userId: String((user && user.id) || ''),
    userName: (user && user.name) || 'Movie Fan',
    rating,
    text,
    containsSpoiler: normalizeSpoilerValue(body && body.containsSpoiler),
    createdAt: new Date().toISOString(),
  };

  try {
    await reviewsCollection.insertOne(review);

    await usersCollection.updateOne(
      { id: String((user && user.id) || '') },
      {
        $inc: { xp: 10 },
        $setOnInsert: {
          id: String((user && user.id) || ''),
          name: (user && user.name) || 'Movie Fan',
          email: (user && user.email) || '',
          passwordHash: 'managed-by-token',
          createdAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );

    const updatedUser = await usersCollection.findOne({ id: String((user && user.id) || '') });

    return {
      review: sanitizeReview(review),
      xpAwarded: true,
      xp: Number((updatedUser && updatedUser.xp) || 0),
      message: 'Review saved successfully',
    };
  } catch (error) {
    return {
      review: null,
      xpAwarded: false,
      message: 'Reviews unavailable right now',
    };
  }
}

router.get(
  '/:movieId',
  safeAsync(async (req, res, next) => {
    try {
      const movieId = String((req.params && req.params.movieId) || '').trim();

      if (!movieId) {
        return res.status(400).json({
          reviews: [],
          message: 'Movie id is required',
          xpAwarded: false,
        });
      }

      const response = await getMovieReviews(movieId);
      return res.status(200).json(response);
    } catch (error) {
      return next(error);
    }
  })
);

router.post(
  '/:movieId',
  auth,
  safeAsync(async (req, res, next) => {
    try {
      const movieId = String((req.params && req.params.movieId) || '').trim();
      const response = await saveMovieReview(req.user || {}, movieId, req.body || {});
      const statusCode =
        response.review ? 201 : response.message === 'Movie id, rating, and review text are required' ? 400 : 200;

      return res.status(statusCode).json(response);
    } catch (error) {
      return next(error);
    }
  })
);

module.exports = router;
