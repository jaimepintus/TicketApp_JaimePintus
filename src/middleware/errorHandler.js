import { env } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({ error: 'Resource not found' });
}

export function errorHandler(err, req, res, next) {
  if (env.nodeEnv !== 'test') {
    console.error(err);
  }

  if (res.headersSent) {
    return next(err);
  }

  return res.status(500).json({ error: 'Internal server error' });
}
