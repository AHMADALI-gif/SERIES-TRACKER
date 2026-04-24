require('dotenv').config();

const mongoose = require('mongoose');
const { getMongoConfig } = require('./env');

const mongoConfig = getMongoConfig();
const MONGODB_URI = mongoConfig.uri;

// Memory storage keeps the app useful when MongoDB is offline.
const memoryStore = {
  users: [],
  watchlist: [],
  reviews: [],
};

const dbState = {
  connected: false,
  lastError: null,
};

mongoose.set('strictQuery', true);

mongoose.connection.on('connected', () => {
  dbState.connected = true;
  dbState.lastError = null;
  console.log('MongoDB connected');
});

mongoose.connection.on('disconnected', () => {
  dbState.connected = false;
  console.log('MongoDB disconnected, fallback mode active');
});

mongoose.connection.on('error', (error) => {
  dbState.connected = false;
  dbState.lastError = error && error.message ? error.message : 'Unknown database error';
  console.log('DB failed, running in fallback mode');
});

async function connectDB() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      autoIndex: false,
    });

    dbState.connected = true;
    dbState.lastError = null;
    return true;
  } catch (error) {
    dbState.connected = false;
    dbState.lastError = error && error.message ? error.message : 'Unknown database error';
    console.log('DB failed, running in fallback mode');
    return false;
  }
}

function isDbConnected() {
  return dbState.connected && mongoose.connection.readyState === 1;
}

function getCollection(name) {
  if (!isDbConnected()) {
    return null;
  }

  try {
    return mongoose.connection.collection(name);
  } catch (error) {
    dbState.lastError = error && error.message ? error.message : 'Collection access failed';
    console.log(`Collection access failed for ${name}, fallback mode will be used when possible`);
    return null;
  }
}

function getDbState() {
  return {
    connected: isDbConnected(),
    lastError: dbState.lastError,
    uriSource: mongoConfig.source,
    configured: mongoConfig.configured,
  };
}

module.exports = {
  connectDB,
  getCollection,
  getDbState,
  isDbConnected,
  memoryStore,
};
