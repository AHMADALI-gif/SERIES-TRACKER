const axios = require('axios');
const express = require('express');
const safeAsync = require('../utils/safeAsync');

const router = express.Router();
const TMDB_KEY = process.env.TMDB_API_KEY || 'demo';
const TMDB_BASE_URL = process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3';
const YOUTUBE_BASE_URL =
  process.env.YOUTUBE_BASE_URL || 'https://www.youtube.com/results?search_query=';

const tmdbClient = axios.create({
  baseURL: TMDB_BASE_URL,
  timeout: 5000,
});

function buildTrailerUrl(title) {
  const safeTitle = encodeURIComponent(`${String(title || 'movie')} official trailer`);
  return `${YOUTUBE_BASE_URL}${safeTitle}`;
}

function normalizeMovie(movie) {
  const title = movie && (movie.title || movie.name) ? movie.title || movie.name : 'Untitled';

  return {
    id: String((movie && movie.id) || ''),
    title,
    overview:
      (movie && movie.overview) || 'No description is available for this title right now.',
    posterPath: movie && movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : '',
    backdropPath:
      movie && movie.backdrop_path ? `https://image.tmdb.org/t/p/w780${movie.backdrop_path}` : '',
    voteAverage: Number((movie && movie.vote_average) || 0),
    releaseDate:
      (movie && (movie.release_date || movie.first_air_date)) || 'Unknown release date',
    trailerUrl: buildTrailerUrl(title),
    source: 'tmdb',
  };
}

async function fetchTmdb(endpoint, params) {
  if (TMDB_KEY === 'demo') {
    throw new Error('TMDB is not configured');
  }

  const response = await tmdbClient.get(endpoint, {
    params: {
      api_key: TMDB_KEY,
      ...params,
    },
  });

  return response.data;
}

router.get(
  '/trending',
  safeAsync(async (req, res, next) => {
    try {
      try {
        const data = await fetchTmdb('/trending/movie/week');
        const results = Array.isArray(data && data.results)
          ? data.results.map(normalizeMovie)
          : [];

        return res.status(200).json({
          results,
          message: results.length ? 'Trending movies loaded' : 'No trending movies found',
        });
      } catch (error) {
        return res.status(200).json({
          results: [],
          message: 'Movie service unavailable',
        });
      }
    } catch (error) {
      return next(error);
    }
  })
);

router.get(
  '/search',
  safeAsync(async (req, res, next) => {
    try {
      const query = String(req.query.q || '').trim();

      if (!query) {
        return res.status(400).json({
          results: [],
          message: 'Search query is required',
        });
      }

      try {
        const data = await fetchTmdb('/search/movie', { query, include_adult: false });
        const results = Array.isArray(data && data.results)
          ? data.results.map(normalizeMovie)
          : [];

        return res.status(200).json({
          results,
          message: results.length ? 'Search results loaded' : 'No movies matched your search',
        });
      } catch (error) {
        return res.status(200).json({
          results: [],
          message: 'Movie service unavailable',
        });
      }
    } catch (error) {
      return next(error);
    }
  })
);

router.get(
  '/random',
  safeAsync(async (req, res, next) => {
    try {
      try {
        const data = await fetchTmdb('/trending/movie/week');
        const results = Array.isArray(data && data.results)
          ? data.results.map(normalizeMovie)
          : [];

        if (!results.length) {
          return res.status(200).json({
            result: null,
            message: 'Movie service unavailable',
          });
        }

        const randomIndex = Math.floor(Math.random() * results.length);

        return res.status(200).json({
          result: results[randomIndex],
          message: 'Random movie loaded',
        });
      } catch (error) {
        return res.status(200).json({
          result: null,
          message: 'Movie service unavailable',
        });
      }
    } catch (error) {
      return next(error);
    }
  })
);

module.exports = router;
