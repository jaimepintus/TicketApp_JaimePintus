import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const accessTokenExpiry = `${env.accessTokenMinutes}m`;
const refreshTokenExpiry = `${env.refreshTokenDays}d`;

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, username: user.username }, env.jwtAccessSecret, {
    expiresIn: accessTokenExpiry
  });
}

export function signRefreshToken(user, jti) {
  return jwt.sign({ sub: user.id, jti }, env.jwtRefreshSecret, {
    expiresIn: refreshTokenExpiry
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtAccessSecret);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwtRefreshSecret);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
