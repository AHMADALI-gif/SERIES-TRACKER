const state = {
  token: localStorage.getItem('seriesTrackerToken') || '',
  user: null,
  selectedMovieId: '',
  selectedMovieTitle: '',
};

const elements = {
  appMessage: document.getElementById('appMessage'),
  serviceGrid: document.getElementById('serviceGrid'),
  healthBadge: document.getElementById('healthBadge'),
  databaseBadge: document.getElementById('databaseBadge'),
  userBadge: document.getElementById('userBadge'),
  registerForm: document.getElementById('registerForm'),
  loginForm: document.getElementById('loginForm'),
  logoutButton: document.getElementById('logoutButton'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  voiceButton: document.getElementById('voiceButton'),
  trendingButton: document.getElementById('trendingButton'),
  randomButton: document.getElementById('randomButton'),
  moviesGrid: document.getElementById('moviesGrid'),
  moviesSectionTitle: document.getElementById('moviesSectionTitle'),
  moodForm: document.getElementById('moodForm'),
  moodSelect: document.getElementById('moodSelect'),
  recommendationGrid: document.getElementById('recommendationGrid'),
  randomResult: document.getElementById('randomResult'),
  watchlistGrid: document.getElementById('watchlistGrid'),
  watchlistEmpty: document.getElementById('watchlistEmpty'),
  aiForm: document.getElementById('aiForm'),
  aiInput: document.getElementById('aiInput'),
  aiReply: document.getElementById('aiReply'),
  reviewsHeading: document.getElementById('reviewsHeading'),
  reviewsList: document.getElementById('reviewsList'),
  reviewForm: document.getElementById('reviewForm'),
  reviewMovieId: document.getElementById('reviewMovieId'),
  reviewMovieTitle: document.getElementById('reviewMovieTitle'),
  reviewRating: document.getElementById('reviewRating'),
  reviewText: document.getElementById('reviewText'),
  reviewSpoiler: document.getElementById('reviewSpoiler'),
};

function setMessage(message, tone) {
  elements.appMessage.textContent = message || 'Ready.';
  elements.appMessage.dataset.tone = tone || 'info';
}

function setHealthBadges(healthData) {
  const safeStatus = (healthData && healthData.status) || 'offline';
  const safeDatabase =
    healthData && healthData.database === 'connected' ? 'connected' : 'fallback';

  elements.healthBadge.textContent = `Server: ${safeStatus}`;
  elements.databaseBadge.textContent = `Database: ${safeDatabase}`;
}

function renderServiceStatus(healthData) {
  clearElement(elements.serviceGrid);

  const services = (healthData && healthData.services) || {};
  const databaseDetails = (healthData && healthData.databaseDetails) || {};

  const cards = [
    {
      title: 'MongoDB',
      state: databaseDetails.connected ? 'live' : 'fallback',
      body: databaseDetails.connected
        ? `Connected using ${databaseDetails.source || 'MONGODB_URI'}.`
        : databaseDetails.configured
          ? `Connection failed from ${databaseDetails.source || 'MONGODB_URI'}. ${databaseDetails.lastError || 'Check your connection string and network access.'}`
          : 'Set MONGODB_URI, MONGO_URL, or MONGODB_URL in Railway to remove temporary memory mode.',
    },
    {
      title: 'TMDB',
      state: services.tmdb && services.tmdb.configured ? 'live' : 'fallback',
      body:
        services.tmdb && services.tmdb.configured
          ? `Live mode enabled from ${services.tmdb.source || 'TMDB_API_KEY'}.`
          : 'Set TMDB_API_KEY or TMDB_KEY in Railway to load live movies and series.',
    },
    {
      title: 'JWT',
      state: services.jwt && services.jwt.configured ? 'live' : 'fallback',
      body:
        services.jwt && services.jwt.configured
          ? `Custom auth secret loaded from ${services.jwt.source || 'JWT_SECRET'}.`
          : 'Set JWT_SECRET or JWT_SECRET_KEY in Railway to replace the fallback secret.',
    },
    {
      title: 'AI Chat',
      state: services.ai && services.ai.configured ? 'live' : 'fallback',
      body:
        services.ai && services.ai.configured
          ? `Live AI key loaded from ${services.ai.source || 'HUGGINGFACE_API_KEY'}.`
          : 'Set HUGGINGFACE_API_KEY, HF_API_KEY, or HUGGING_FACE_API_KEY to enable AI chat.',
    },
  ];

  cards.forEach((cardData) => {
    const card = document.createElement('article');
    card.className = 'status-card';
    card.dataset.state = cardData.state;

    const title = document.createElement('h3');
    title.textContent = cardData.title;

    const body = document.createElement('p');
    body.textContent = cardData.body;

    card.appendChild(title);
    card.appendChild(body);
    elements.serviceGrid.appendChild(card);
  });
}

function setUserBadge() {
  if (state.user && state.user.name) {
    elements.userBadge.textContent = `${state.user.name} | XP ${Number(state.user.xp || 0)}`;
    return;
  }

  elements.userBadge.textContent = 'Guest mode';
}

function saveToken(token) {
  state.token = token || '';

  if (state.token) {
    localStorage.setItem('seriesTrackerToken', state.token);
  } else {
    localStorage.removeItem('seriesTrackerToken');
  }
}

async function apiFetch(url, options = {}) {
  const method = options.method || 'GET';
  const headers = {
    ...(options.headers || {}),
  };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    let data = {};

    try {
      data = await response.json();
    } catch (parseError) {
      data = {};
    }

    return {
      ok: response.ok,
      status: response.status,
      data,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: {
        error: 'Service unavailable',
      },
    };
  }
}

function createEmptyCard(message) {
  const emptyCard = document.createElement('div');
  emptyCard.className = 'empty-card';
  emptyCard.textContent = message;
  return emptyCard;
}

function clearElement(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function createMovieCard(movie, source) {
  const safeMovie = {
    id: String((movie && (movie.movieId || movie.id)) || ''),
    title: (movie && movie.title) || 'Untitled',
    overview: (movie && movie.overview) || 'No description available.',
    posterPath: (movie && movie.posterPath) || '',
    releaseDate: (movie && movie.releaseDate) || 'Unknown release date',
    voteAverage: Number((movie && movie.voteAverage) || 0),
    mediaType: (movie && movie.mediaType) || '',
    typeLabel: (movie && movie.typeLabel) || 'Title',
    trailerUrl: (movie && movie.trailerUrl) || '',
  };

  const card = document.createElement('article');
  card.className = 'movie-card';

  const poster = document.createElement(safeMovie.posterPath ? 'img' : 'div');
  poster.className = 'movie-poster';

  if (safeMovie.posterPath) {
    poster.src = safeMovie.posterPath;
    poster.alt = `${safeMovie.title} poster`;
    poster.loading = 'lazy';
  } else {
    poster.textContent = 'Poster unavailable';
    poster.style.display = 'grid';
    poster.style.placeItems = 'center';
    poster.style.color = 'rgba(244, 239, 231, 0.7)';
  }

  const content = document.createElement('div');
  content.className = 'movie-content';

  const title = document.createElement('h3');
  title.className = 'movie-title';
  title.textContent = safeMovie.title;

  const meta = document.createElement('div');
  meta.className = 'movie-meta';

  const releaseTag = document.createElement('span');
  releaseTag.textContent = safeMovie.releaseDate;

  const typeTag = document.createElement('span');
  typeTag.textContent = safeMovie.typeLabel;

  const ratingTag = document.createElement('span');
  ratingTag.textContent = `Rating ${safeMovie.voteAverage.toFixed(1)}`;

  meta.appendChild(releaseTag);
  meta.appendChild(typeTag);
  meta.appendChild(ratingTag);

  const overview = document.createElement('p');
  overview.className = 'movie-overview';
  overview.textContent = safeMovie.overview;

  const actions = document.createElement('div');
  actions.className = 'movie-actions';

  const watchlistButton = document.createElement('button');
  watchlistButton.type = 'button';
  watchlistButton.className = 'ghost-button';
  watchlistButton.dataset.action = 'watchlist';
  watchlistButton.dataset.source = source || 'movies';
  watchlistButton.dataset.movieId = safeMovie.id;
  watchlistButton.dataset.title = safeMovie.title;
  watchlistButton.dataset.overview = safeMovie.overview;
  watchlistButton.dataset.posterPath = safeMovie.posterPath;
  watchlistButton.dataset.releaseDate = safeMovie.releaseDate;
  watchlistButton.dataset.voteAverage = String(safeMovie.voteAverage);
  watchlistButton.dataset.mediaType = safeMovie.mediaType;
  watchlistButton.dataset.typeLabel = safeMovie.typeLabel;
  watchlistButton.dataset.trailerUrl = safeMovie.trailerUrl;
  watchlistButton.textContent = source === 'watchlist' ? 'Remove from Watchlist' : 'Add to Watchlist';
  watchlistButton.dataset.action = source === 'watchlist' ? 'remove-watchlist' : 'watchlist';

  const reviewsButton = document.createElement('button');
  reviewsButton.type = 'button';
  reviewsButton.className = 'ghost-button';
  reviewsButton.dataset.action = 'reviews';
  reviewsButton.dataset.movieId = safeMovie.id;
  reviewsButton.dataset.title = safeMovie.title;
  reviewsButton.textContent = 'Open Reviews';

  actions.appendChild(watchlistButton);
  actions.appendChild(reviewsButton);

  if (safeMovie.trailerUrl) {
    const trailerLink = document.createElement('a');
    trailerLink.href = safeMovie.trailerUrl;
    trailerLink.target = '_blank';
    trailerLink.rel = 'noopener noreferrer';
    trailerLink.className = 'primary-button';
    trailerLink.textContent = 'Trailer';
    actions.appendChild(trailerLink);
  }

  content.appendChild(title);
  content.appendChild(meta);
  content.appendChild(overview);
  content.appendChild(actions);

  card.appendChild(poster);
  card.appendChild(content);

  return card;
}

function renderMovieList(container, items, emptyMessage, source) {
  clearElement(container);

  if (!Array.isArray(items) || !items.length) {
    container.appendChild(createEmptyCard(emptyMessage));
    return;
  }

  items.forEach((item) => {
    container.appendChild(createMovieCard(item, source));
  });
}

function renderReviews(items, emptyMessage) {
  clearElement(elements.reviewsList);

  if (!Array.isArray(items) || !items.length) {
    elements.reviewsList.appendChild(createEmptyCard(emptyMessage));
    return;
  }

  items.forEach((review) => {
    const card = document.createElement('article');
    card.className = 'review-card';

    const content = document.createElement('div');
    content.className = 'review-content';

    const title = document.createElement('h3');
    title.className = 'review-title';
    title.textContent = `${review.userName || 'Movie Fan'} rated ${Number(
      review.rating || 0
    ).toFixed(0)}/5`;

    const meta = document.createElement('div');
    meta.className = 'review-meta';

    const dateTag = document.createElement('span');
    dateTag.textContent = review.createdAt || 'Unknown date';

    const spoilerTag = document.createElement('span');
    spoilerTag.textContent = review.containsSpoiler ? 'Spoiler' : 'No spoiler';

    meta.appendChild(dateTag);
    meta.appendChild(spoilerTag);

    const text = document.createElement('p');
    text.className = review.containsSpoiler ? 'review-text spoiler-blur' : 'review-text';
    text.textContent = review.text || 'No review text available.';

    content.appendChild(title);
    content.appendChild(meta);
    content.appendChild(text);
    card.appendChild(content);

    elements.reviewsList.appendChild(card);
  });
}

function getMovieFromDataset(target) {
  return {
    id: target.dataset.movieId || '',
    movieId: target.dataset.movieId || '',
    title: target.dataset.title || 'Untitled',
    overview: target.dataset.overview || 'No description available.',
    posterPath: target.dataset.posterPath || '',
    releaseDate: target.dataset.releaseDate || 'Unknown release date',
    voteAverage: Number(target.dataset.voteAverage || 0),
    mediaType: target.dataset.mediaType || '',
    typeLabel: target.dataset.typeLabel || 'Title',
    trailerUrl: target.dataset.trailerUrl || '',
  };
}

function updateReviewContext(movieId, title) {
  state.selectedMovieId = movieId || '';
  state.selectedMovieTitle = title || '';
  elements.reviewMovieId.value = state.selectedMovieId;
  elements.reviewMovieTitle.value = state.selectedMovieTitle;
  elements.reviewsHeading.textContent = state.selectedMovieTitle
    ? `Reviews for ${state.selectedMovieTitle}`
    : 'Reviews';
}

async function loadHealth() {
  const response = await apiFetch('/health');

  if (!response.ok && response.status !== 200) {
    setHealthBadges({ status: 'offline', database: 'unknown' });
    setMessage('Server health check failed. If the backend is stopped, start it first.', 'error');
    return;
  }

  setHealthBadges(response.data || {});
  renderServiceStatus(response.data || {});

  const services = (response.data && response.data.services) || {};
  const databaseDetails = (response.data && response.data.databaseDetails) || {};

  const coreNotes = [];
  const optionalNotes = [];

  if (!databaseDetails.connected) {
    coreNotes.push('MongoDB is not connected');
  }

  if (!services.tmdb || !services.tmdb.configured) {
    coreNotes.push('TMDB key is missing');
  }

  if (!services.ai || !services.ai.configured) {
    optionalNotes.push('AI key is missing');
  }

  if (!services.jwt || !services.jwt.configured) {
    optionalNotes.push('JWT is using the fallback secret');
  }

  if (coreNotes.length) {
    setMessage(
      `${coreNotes.join(', ')}. Open System Status below and add the missing Railway variables.`,
      'error'
    );
    return;
  }

  if (optionalNotes.length) {
    setMessage(`${optionalNotes.join(', ')}. Core browsing features are still live.`, 'info');
    return;
  }

  setMessage('All core services are configured. Live mode is active where connections succeed.', 'success');
}

async function loadCurrentUser() {
  if (!state.token) {
    state.user = null;
    setUserBadge();
    return;
  }

  const response = await apiFetch('/api/auth/me');

  if (!response.ok) {
    saveToken('');
    state.user = null;
    setUserBadge();
    return;
  }

  state.user = response.data && response.data.user ? response.data.user : null;
  setUserBadge();
}

async function loadTrending() {
  elements.moviesSectionTitle.textContent = 'Trending Movies & Series';

  const response = await apiFetch('/api/movies/trending');
  const results = response.data && Array.isArray(response.data.results) ? response.data.results : [];

  renderMovieList(
    elements.moviesGrid,
    results,
    (response.data && response.data.message) || 'Service unavailable',
    'movies'
  );

  if (response.data && response.data.message) {
    setMessage(response.data.message, results.length ? 'info' : 'error');
  }
}

async function searchMovies(query) {
  const safeQuery = String(query || '').trim();

  if (!safeQuery) {
    setMessage('Enter a movie name before searching.', 'error');
    return;
  }

  elements.moviesSectionTitle.textContent = `Search Results for "${safeQuery}"`;

  const response = await apiFetch(`/api/movies/search?q=${encodeURIComponent(safeQuery)}`);
  const results = response.data && Array.isArray(response.data.results) ? response.data.results : [];

  renderMovieList(
    elements.moviesGrid,
    results,
    (response.data && response.data.message) || 'Service unavailable',
    'movies'
  );

  if (response.data && response.data.message) {
    setMessage(response.data.message, results.length ? 'success' : 'error');
  }
}

async function loadRandomMovie() {
  const response = await apiFetch('/api/movies/random');
  const result = response.data && response.data.result ? [response.data.result] : [];

  renderMovieList(
    elements.randomResult,
    result,
    (response.data && response.data.message) || 'Service unavailable',
    'random'
  );

  if (response.data && response.data.message) {
    setMessage(response.data.message, result.length ? 'success' : 'error');
  }
}

async function loadMoodRecommendations() {
  const mood = elements.moodSelect.value || 'happy';
  const response = await apiFetch(
    `/api/recommendations/mood?mood=${encodeURIComponent(mood)}`
  );
  const results = response.data && Array.isArray(response.data.results) ? response.data.results : [];

  renderMovieList(
    elements.recommendationGrid,
    results,
    (response.data && response.data.message) || 'Service unavailable',
    'recommendations'
  );

  if (response.data && response.data.message) {
    setMessage(response.data.message, results.length ? 'success' : 'error');
  }
}

async function loadWatchlist() {
  if (!state.token) {
    clearElement(elements.watchlistGrid);
    elements.watchlistEmpty.textContent =
      'Log in to use your watchlist. The rest of the app works as a guest.';
    return;
  }

  const response = await apiFetch('/api/watchlist');

  if (!response.ok) {
    clearElement(elements.watchlistGrid);
    elements.watchlistEmpty.textContent =
      (response.data && response.data.error) || 'Watchlist service unavailable.';
    return;
  }

  const items = response.data && Array.isArray(response.data.items) ? response.data.items : [];
  elements.watchlistEmpty.textContent = items.length
    ? `Saved in ${response.data.mode || 'safe'} mode`
    : 'Your watchlist is empty.';

  renderMovieList(
    elements.watchlistGrid,
    items,
    'Your watchlist is empty.',
    'watchlist'
  );
}

async function addToWatchlist(movie) {
  if (!state.token) {
    setMessage('Please log in before saving to your watchlist.', 'error');
    return;
  }

  const response = await apiFetch('/api/watchlist', {
    method: 'POST',
    body: movie,
  });

  if (!response.ok && response.status !== 200 && response.status !== 201) {
    setMessage(
      (response.data && response.data.error) || 'Could not save the movie to your watchlist.',
      'error'
    );
    return;
  }

  setMessage(
    (response.data && response.data.message) || 'Movie saved to watchlist.',
    response.data && response.data.created ? 'success' : 'info'
  );
  await loadWatchlist();
}

async function removeFromWatchlist(movieId) {
  const safeMovieId = String(movieId || '').trim();

  if (!state.token) {
    setMessage('Please log in before editing your watchlist.', 'error');
    return;
  }

  if (!safeMovieId) {
    setMessage('Could not identify the watchlist item to remove.', 'error');
    return;
  }

  const response = await apiFetch(`/api/watchlist/${encodeURIComponent(safeMovieId)}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    setMessage(
      (response.data && response.data.message) || 'Could not remove the movie right now.',
      'error'
    );
    return;
  }

  setMessage(
    (response.data && response.data.message) || 'Movie removed from watchlist.',
    response.data && response.data.removed ? 'success' : 'info'
  );
  await loadWatchlist();
}

async function loadReviews(movieId, title) {
  const safeMovieId = String(movieId || '').trim();
  const safeTitle = String(title || 'Selected Movie').trim();

  if (!safeMovieId) {
    updateReviewContext('', '');
    renderReviews([], 'Select a movie to load reviews.');
    return;
  }

  updateReviewContext(safeMovieId, safeTitle);

  const response = await apiFetch(`/api/reviews/${encodeURIComponent(safeMovieId)}`);
  const reviews = response.data && Array.isArray(response.data.reviews) ? response.data.reviews : [];

  renderReviews(
    reviews,
    (response.data && response.data.message) || 'No reviews available right now.'
  );

  if (response.data && response.data.message) {
    setMessage(response.data.message, reviews.length ? 'info' : 'error');
  }
}

async function submitReview() {
  const movieId = elements.reviewMovieId.value || '';
  const movieTitle = elements.reviewMovieTitle.value || '';
  const reviewText = elements.reviewText.value.trim();

  if (!state.token) {
    setMessage('Please log in before posting reviews.', 'error');
    return;
  }

  if (!movieId) {
    setMessage('Select a movie before posting a review.', 'error');
    return;
  }

  if (!reviewText) {
    setMessage('Write a short review before posting.', 'error');
    return;
  }

  const response = await apiFetch(`/api/reviews/${encodeURIComponent(movieId)}`, {
    method: 'POST',
    body: {
      rating: Number(elements.reviewRating.value || 5),
      text: reviewText,
      containsSpoiler: Boolean(elements.reviewSpoiler.checked),
    },
  });

  if (!response.ok && response.status !== 200 && response.status !== 201) {
    setMessage(
      (response.data && response.data.message) || 'Could not save your review right now.',
      'error'
    );
    return;
  }

  if (response.data && response.data.xp !== undefined && state.user) {
    state.user.xp = Number(response.data.xp || state.user.xp || 0);
    setUserBadge();
  }

  elements.reviewText.value = '';
  elements.reviewSpoiler.checked = false;

  setMessage(
    (response.data && response.data.message) || 'Review saved successfully.',
    response.data && response.data.review ? 'success' : 'info'
  );

  await loadReviews(movieId, movieTitle);
}

async function sendAiMessage() {
  const prompt = elements.aiInput.value.trim();

  if (!prompt) {
    setMessage('Type a movie question before sending it to AI.', 'error');
    return;
  }

  elements.aiReply.textContent = 'Thinking safely...';

  const response = await apiFetch('/api/ai/chat', {
    method: 'POST',
    body: { message: prompt },
  });

  const reply = (response.data && response.data.reply) || 'AI unavailable, try later';

  elements.aiReply.textContent = reply;
  setMessage(reply === 'AI unavailable, try later' ? reply : 'AI reply loaded.', 'info');
}

function startVoiceSearch() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    setMessage('Voice search is not supported in this browser.', 'error');
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript =
      event &&
      event.results &&
      event.results[0] &&
      event.results[0][0] &&
      event.results[0][0].transcript
        ? event.results[0][0].transcript
        : '';

    elements.searchInput.value = transcript;
    setMessage(`Voice search captured: ${transcript || 'nothing detected'}`, 'info');

    if (transcript) {
      searchMovies(transcript);
    }
  };

  recognition.onerror = () => {
    setMessage('Voice search failed. Please try typing instead.', 'error');
  };

  recognition.start();
}

function bindMovieActions(container) {
  container.addEventListener('click', async (event) => {
    const actionTarget = event.target.closest('button[data-action]');

    if (!actionTarget) {
      return;
    }

    const action = actionTarget.dataset.action || '';
    const movie = getMovieFromDataset(actionTarget);

    if (action === 'watchlist') {
      await addToWatchlist(movie);
      return;
    }

    if (action === 'remove-watchlist') {
      await removeFromWatchlist(movie.id);
      return;
    }

    if (action === 'reviews') {
      await loadReviews(movie.id, movie.title);
    }
  });
}

async function handleRegister(event) {
  event.preventDefault();

  const formData = new FormData(elements.registerForm);
  const payload = {
    name: String(formData.get('name') || '').trim(),
    email: String(formData.get('email') || '').trim(),
    password: String(formData.get('password') || ''),
  };

  const response = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: payload,
  });

  if (!response.ok) {
    setMessage((response.data && response.data.error) || 'Registration failed.', 'error');
    return;
  }

  saveToken(response.data && response.data.token ? response.data.token : '');
  state.user = response.data && response.data.user ? response.data.user : null;
  setUserBadge();
  elements.registerForm.reset();
  setMessage(
    (response.data && response.data.persistence) ||
      (response.data && response.data.message) ||
      'Registered successfully.',
    response.data && response.data.mode === 'database' ? 'success' : 'error'
  );
  await loadWatchlist();
}

async function handleLogin(event) {
  event.preventDefault();

  const formData = new FormData(elements.loginForm);
  const payload = {
    email: String(formData.get('email') || '').trim(),
    password: String(formData.get('password') || ''),
  };

  const response = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: payload,
  });

  if (!response.ok) {
    setMessage((response.data && response.data.error) || 'Login failed.', 'error');
    return;
  }

  saveToken(response.data && response.data.token ? response.data.token : '');
  state.user = response.data && response.data.user ? response.data.user : null;
  setUserBadge();
  elements.loginForm.reset();
  setMessage(
    (response.data && response.data.persistence) ||
      (response.data && response.data.message) ||
      'Logged in successfully.',
    response.data && response.data.mode === 'database' ? 'success' : 'error'
  );
  await loadWatchlist();
}

function handleLogout() {
  saveToken('');
  state.user = null;
  setUserBadge();
  clearElement(elements.watchlistGrid);
  elements.watchlistEmpty.textContent =
    'Logged out. Public movie features still work without authentication.';
  setMessage('Logged out safely.', 'info');
}

async function startup() {
  bindMovieActions(elements.moviesGrid);
  bindMovieActions(elements.recommendationGrid);
  bindMovieActions(elements.randomResult);
  bindMovieActions(elements.watchlistGrid);

  elements.registerForm.addEventListener('submit', handleRegister);
  elements.loginForm.addEventListener('submit', handleLogin);
  elements.logoutButton.addEventListener('click', handleLogout);

  elements.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    searchMovies(elements.searchInput.value);
  });

  elements.voiceButton.addEventListener('click', startVoiceSearch);
  elements.trendingButton.addEventListener('click', loadTrending);
  elements.randomButton.addEventListener('click', loadRandomMovie);

  elements.moodForm.addEventListener('submit', (event) => {
    event.preventDefault();
    loadMoodRecommendations();
  });

  elements.aiForm.addEventListener('submit', (event) => {
    event.preventDefault();
    sendAiMessage();
  });

  elements.reviewForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitReview();
  });

  await loadHealth();
  await loadCurrentUser();
  await loadTrending();
  await loadMoodRecommendations();
  await loadRandomMovie();
  await loadWatchlist();
  renderReviews([], 'Select a movie to load reviews.');
}

startup();
