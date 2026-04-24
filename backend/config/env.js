function getFirstNonEmptyValue(keys, fallbackValue) {
  const matchedKey = keys.find((key) => {
    const value = process.env[key];
    return typeof value === 'string' && value.trim() !== '';
  });

  return {
    key: matchedKey || null,
    value: matchedKey ? process.env[matchedKey].trim() : fallbackValue,
  };
}

function getMongoConfig() {
  const result = getFirstNonEmptyValue(
    ['MONGODB_URI', 'MONGO_URL', 'MONGODB_URL'],
    'mongodb://127.0.0.1:27017/series_tracker'
  );

  return {
    uri: result.value,
    source: result.key || 'fallback',
    configured: Boolean(result.key),
  };
}

function getTmdbConfig() {
  const result = getFirstNonEmptyValue(['TMDB_API_KEY', 'TMDB_KEY'], 'demo');

  return {
    apiKey: result.value,
    source: result.key || 'fallback',
    configured: result.value !== 'demo',
  };
}

function getJwtConfig() {
  const result = getFirstNonEmptyValue(['JWT_SECRET', 'JWT_SECRET_KEY'], 'fallback_secret');

  return {
    secret: result.value,
    source: result.key || 'fallback',
    configured: result.value !== 'fallback_secret',
  };
}

function getAiConfig() {
  const result = getFirstNonEmptyValue(
    ['HUGGINGFACE_API_KEY', 'HF_API_KEY', 'HUGGING_FACE_API_KEY'],
    'demo'
  );

  const urlResult = getFirstNonEmptyValue(
    ['HUGGINGFACE_API_URL'],
    'https://api-inference.huggingface.co/models/google/flan-t5-base'
  );

  return {
    apiKey: result.value,
    apiUrl: urlResult.value,
    source: result.key || 'fallback',
    configured: result.value !== 'demo',
  };
}

module.exports = {
  getAiConfig,
  getJwtConfig,
  getMongoConfig,
  getTmdbConfig,
};
