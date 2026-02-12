import crypto from 'crypto';
import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter, refreshLimiter } from '../middleware/rateLimiter.js';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../services/tokenService.js';
import { hashPassword, verifyPassword } from '../services/passwordService.js';
import { isValidPassword, isValidUsername } from '../utils/validators.js';

const failedLoginMap = new Map();
const MAX_FAILED = 5;
const LOCK_WINDOW_MS = 10 * 60 * 1000;

const router = Router();

function isLocked(username) {
  const current = failedLoginMap.get(username);
  return current && current.count >= MAX_FAILED && current.lockedUntil > Date.now();
}

function registerFailure(username) {
  const current = failedLoginMap.get(username) || { count: 0, lockedUntil: 0 };
  const count = current.count + 1;
  const lockedUntil = count >= MAX_FAILED ? Date.now() + LOCK_WINDOW_MS : 0;
  failedLoginMap.set(username, { count, lockedUntil });
}

function clearFailure(username) {
  failedLoginMap.delete(username);
}

router.post('/register', async (req, res, next) => {
  try {
    const { username, password, role } = req.body;
    if (!isValidUsername(username) || !isValidPassword(password)) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const safeRole = role === 'ADMIN' ? 'ADMIN' : 'USER';
    const passwordHash = await hashPassword(password);
    await pool.execute('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)', [username, passwordHash, safeRole]);
    return res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Username already in use' });
    }
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!isValidUsername(username) || !isValidPassword(password)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    if (isLocked(username)) {
      return res.status(429).json({ error: 'Too many attempts. Retry later.' });
    }

    const [rows] = await pool.execute('SELECT id, username, password_hash, role FROM users WHERE username = ?', [username]);
    const user = rows[0];
    if (!user) {
      registerFailure(username);
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isMatch = await verifyPassword(password, user.password_hash);
    if (!isMatch) {
      registerFailure(username);
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    clearFailure(username);
    const jti = crypto.randomUUID();
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user, jti);
    const refreshHash = hashToken(refreshToken);

    await pool.execute(
      'INSERT INTO tokens (user_id, token_hash, jti, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
      [user.id, refreshHash, jti, Number(process.env.REFRESH_TOKEN_DAYS || 7)]
    );

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === 'true',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.json({ accessToken });
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', refreshLimiter, async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refresh_token;
    if (!refreshToken) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const decoded = verifyRefreshToken(refreshToken);
    const [rows] = await pool.execute(
      'SELECT id, user_id, revoked_at, expires_at FROM tokens WHERE jti = ? AND token_hash = ? LIMIT 1',
      [decoded.jti, hashToken(refreshToken)]
    );

    const record = rows[0];
    if (!record || record.revoked_at || new Date(record.expires_at).getTime() < Date.now()) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const [users] = await pool.execute('SELECT id, username, role FROM users WHERE id = ?', [decoded.sub]);
    const user = users[0];
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const accessToken = signAccessToken(user);
    return res.json({ accessToken });
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refresh_token;
    if (refreshToken) {
      try {
        const decoded = verifyRefreshToken(refreshToken);
        await pool.execute('UPDATE tokens SET revoked_at = NOW() WHERE jti = ?', [decoded.jti]);
      } catch {
        // ignore invalid token at logout
      }
    }
    res.clearCookie('refresh_token');
    return res.json({ message: 'Logged out successfully' });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT id, username, role, created_at FROM users WHERE id = ?', [req.user.sub]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

export default router;
