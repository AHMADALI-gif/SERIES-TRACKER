const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const { getCollection, isDbConnected, memoryStore } = require('../config/db');
const safeAsync = require('../utils/safeAsync');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password || '')).digest('hex');
}

function sanitizeUser(user) {
  return {
    id: String((user && (user.id || user._id)) || ''),
    name: (user && user.name) || 'Guest',
    email: (user && user.email) || '',
    xp: Number((user && user.xp) || 0),
  };
}

function createToken(user) {
  return jwt.sign(
    {
      id: String((user && (user.id || user._id)) || ''),
      name: (user && user.name) || 'Guest',
      email: (user && user.email) || '',
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

async function findUserByEmail(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!normalizedEmail) {
    return null;
  }

  const usersCollection = getCollection('users');

  if (isDbConnected() && usersCollection) {
    try {
      const dbUser = await usersCollection.findOne({ email: normalizedEmail });

      if (dbUser) {
        return dbUser;
      }
    } catch (error) {
      console.log('User lookup failed in database, falling back to memory');
    }
  }

  return memoryStore.users.find((user) => user.email === normalizedEmail) || null;
}

async function findUserById(userId) {
  const normalizedId = String(userId || '').trim();

  if (!normalizedId) {
    return null;
  }

  const usersCollection = getCollection('users');

  if (isDbConnected() && usersCollection) {
    try {
      const dbUser = await usersCollection.findOne({ id: normalizedId });

      if (dbUser) {
        return dbUser;
      }
    } catch (error) {
      console.log('User lookup by id failed in database, falling back to memory');
    }
  }

  return memoryStore.users.find((user) => user.id === normalizedId) || null;
}

async function saveUser(user) {
  const usersCollection = getCollection('users');

  if (isDbConnected() && usersCollection) {
    try {
      await usersCollection.insertOne(user);
      return 'database';
    } catch (error) {
      console.log('User save failed in database, saving to memory');
    }
  }

  memoryStore.users.push(user);
  return 'memory';
}

function getAuthMode() {
  return isDbConnected() ? 'database' : 'memory';
}

router.post(
  '/register',
  safeAsync(async (req, res, next) => {
    try {
      const name = String(req.body.name || '').trim() || 'Guest';
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const existingUser = await findUserByEmail(email);

      if (existingUser) {
        return res.status(409).json({ error: 'User already exists' });
      }

      const user = {
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash: hashPassword(password),
        xp: 0,
        createdAt: new Date().toISOString(),
      };

      const mode = await saveUser(user);
      const token = createToken(user);

      return res.status(201).json({
        message: 'Registered successfully',
        token,
        user: sanitizeUser(user),
        mode,
        persistence:
          mode === 'database'
            ? 'Account saved to MongoDB'
            : 'Database offline, account is temporary until MongoDB connects',
      });
    } catch (error) {
      return next(error);
    }
  })
);

router.post(
  '/login',
  safeAsync(async (req, res, next) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const user = await findUserByEmail(email);

      if (!user || user.passwordHash !== hashPassword(password)) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = createToken(user);

      return res.status(200).json({
        message: 'Login successful',
        token,
        user: sanitizeUser(user),
        mode: getAuthMode(),
        persistence:
          getAuthMode() === 'database'
            ? 'Account loaded from MongoDB'
            : 'Database offline, account is currently running in temporary memory mode',
      });
    } catch (error) {
      return next(error);
    }
  })
);

router.get(
  '/me',
  auth,
  safeAsync(async (req, res, next) => {
    try {
      const user = await findUserById(req.user && req.user.id);

      if (!user) {
        return res.status(200).json({
          user: {
            id: String((req.user && req.user.id) || ''),
            name: (req.user && req.user.name) || 'Guest',
            email: (req.user && req.user.email) || '',
            xp: 0,
          },
          mode: 'token',
        });
      }

      return res.status(200).json({
        user: sanitizeUser(user),
        mode: getAuthMode(),
      });
    } catch (error) {
      return next(error);
    }
  })
);

module.exports = router;
