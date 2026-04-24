const axios = require('axios');
const express = require('express');
const { getTmdbConfig } = require('../config/env');
const safeAsync = require('../utils/safeAsync');

const router = express.Router();
const tmdbConfig = getTmdbConfig();
const TMDB_KEY = tmdbConfig.apiKey;
const TMDB_BASE_URL = process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3';
const YOUTUBE_BASE_URL =
  process.env.YOUTUBE_BASE_URL || 'https://www.youtube.com/results?search_query=';

const tmdbClient = axios.create({
  baseURL: TMDB_BASE_URL,
  timeout: 5000,
});

const moodMap = {
  happy: {
    label: 'Happy',
    genres: '35,10749',
    fallback: [
      {
        id: 'happy-1',
        title: 'Sunny Side Stories',
        overview: 'A cozy fallback pick for a cheerful mood when live recommendations are offline.',
        releaseDate: 'Curated pick',
      },
      {
        id: 'happy-2',
        title: 'Laugh Track Lane',
        overview: 'A light comedy-style suggestion selected locally for feel-good sessions.',
        releaseDate: 'Curated pick',
      },
    ],
  },
  intense: {
    label: 'Intense',
    genres: '28,53',
    fallback: [
      {
        id: 'intense-1',
        title: 'Midnight Escape',
        overview: 'A tense fallback recommendation for action and thriller fans.',
        releaseDate: 'Curated pick',
      },
      {
        id: 'intense-2',
        title: 'Redline Pursuit',
        overview: 'A fast, high-stakes local recommendation when the API is unavailable.',
        releaseDate: 'Curated pick',
      },
    ],
  },
  thoughtful: {
    label: 'Thoughtful',
    genres: '18,99',
    fallback: [
      {
        id: 'thoughtful-1',
        title: 'Quiet Signals',
        overview: 'A reflective fallback pick for slower, character-driven viewing.',
        releaseDate: 'Curated pick',
      },
      {
        id: 'thoughtful-2',
        title: 'Open Window',
        overview: 'A locally suggested drama-style title for thoughtful evenings.',
        releaseDate: 'Curated pick',
      },
    ],
  },
  adventurous: {
    label: 'Adventurous',
    genres: '12,14,878',
    fallback: [
      {
        id: 'adventurous-1',
        title: 'Sky Harbor',
        overview: 'A local adventure fallback recommendation with big-world energy.',
        releaseDate: 'Curated pick',
      },
      {
        id: 'adventurous-2',
        title: 'Orbit Trail',
        overview: 'A sci-fi flavored fallback title for discovery-driven moods.',
        releaseDate: 'Curated pick',
      },
    ],
  },
  cozy: {
    label: 'Cozy',
    genres: '16,35,10751',
    fallback: [
      {
        id: 'cozy-1',
        title: 'Warm Lights',
        overview: 'A mellow fallback suggestion for low-stress movie nights.',
        releaseDate: 'Curated pick',
      },
      {
        id: 'cozy-2',
        title: 'Home Sofa Club',
        overview: 'A soft, easy local recommendation when the movie API is unavailable.',
        releaseDate: 'Curated pick',
      },
    ],
  },
};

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
    voteAverage: Number((movie && movie.vote_average) || 0),
    releaseDate:
      (movie && (movie.release_date || movie.first_air_date)) || 'Unknown release date',
    trailerUrl: buildTrailerUrl(title),
    source: 'tmdb',
  };
}

function normalizeFallbackMovie(movie) {
  return {
    id: String((movie && movie.id) || ''),
    title: (movie && movie.title) || 'Untitled',
    overview: (movie && movie.overview) || 'No description available.',
    posterPath: '',
    voteAverage: 0,
    releaseDate: (movie && movie.releaseDate) || 'Curated pick',
    trailerUrl: buildTrailerUrl((movie && movie.title) || 'movie'),
    source: 'fallback',
  };
}

async function fetchRecommendations(genres) {
  if (TMDB_KEY === 'demo') {
    throw new Error('TMDB is not configured');
  }

  const response = await tmdbClient.get('/discover/movie', {
    params: {
      api_key: TMDB_KEY,
      with_genres: genres,
      include_adult: false,
      sort_by: 'popularity.desc',
    },
  });

  return response.data;
}

router.get(
  '/mood',
  safeAsync(async (req, res, next) => {
    try {
      const requestedMood = String(req.query.mood || 'happy').trim().toLowerCase();
      const mood = moodMap[requestedMood] || moodMap.happy;

      try {
        const data = await fetchRecommendations(mood.genres);
        const results = Array.isArray(data && data.results)
          ? data.results.slice(0, 10).map(normalizeMovie)
          : [];

        return res.status(200).json({
          mood: mood.label,
          results,
          message: results.length
            ? `Mood recommendations loaded for ${mood.label.toLowerCase()}`
            : 'No recommendations found for this mood',
        });
      } catch (error) {
        return res.status(200).json({
          mood: mood.label,
          results: mood.fallback.map(normalizeFallbackMovie),
          message: tmdbConfig.configured
            ? 'TMDB recommendation request failed, showing local fallback picks'
            : 'TMDB key missing, set TMDB_API_KEY or TMDB_KEY in Railway to remove fallback recommendations',
        });
      }
    } catch (error) {
      return next(error);
    }
  })
);

module.exports = router;
