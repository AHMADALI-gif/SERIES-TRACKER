const axios = require('axios');
const express = require('express');
const safeAsync = require('../utils/safeAsync');

const router = express.Router();
const HUGGINGFACE_API_KEY = process.env.HUGGINGFACE_API_KEY || 'demo';
const HUGGINGFACE_API_URL =
  process.env.HUGGINGFACE_API_URL ||
  'https://api-inference.huggingface.co/models/google/flan-t5-base';

const aiClient = axios.create({
  timeout: 5000,
});

function extractReply(data, originalPrompt) {
  if (Array.isArray(data) && data[0] && data[0].generated_text) {
    return String(data[0].generated_text).replace(originalPrompt, '').trim();
  }

  if (data && data.generated_text) {
    return String(data.generated_text).replace(originalPrompt, '').trim();
  }

  if (Array.isArray(data) && data[0] && data[0].summary_text) {
    return String(data[0].summary_text).trim();
  }

  return '';
}

router.post(
  '/chat',
  safeAsync(async (req, res, next) => {
    try {
      const message = String((req.body && req.body.message) || '').trim();

      if (!message) {
        return res.status(400).json({ reply: 'Please enter a message.' });
      }

      if (HUGGINGFACE_API_KEY === 'demo') {
        return res.status(200).json({ reply: 'AI unavailable, try later' });
      }

      const prompt = `You are a helpful OTT and movie assistant. User message: ${message}\nAssistant:`;

      try {
        const response = await aiClient.post(
          HUGGINGFACE_API_URL,
          {
            inputs: prompt,
            parameters: {
              max_new_tokens: 120,
              return_full_text: false,
            },
          },
          {
            headers: {
              Authorization: `Bearer ${HUGGINGFACE_API_KEY}`,
              'Content-Type': 'application/json',
            },
          }
        );

        const reply = extractReply(response.data, prompt);

        if (!reply) {
          return res.status(200).json({ reply: 'AI unavailable, try later' });
        }

        return res.status(200).json({ reply });
      } catch (error) {
        return res.status(200).json({ reply: 'AI unavailable, try later' });
      }
    } catch (error) {
      return next(error);
    }
  })
);

module.exports = router;
