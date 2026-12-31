const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { RefreshToken } = require('../models');

const COOKIE_NAME = 'refresh_token';
const REFRESH_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production' || env.COOKIE_SAMESITE === 'none',
  sameSite: env.COOKIE_SAMESITE,
  path: '/api/auth',
};

const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const createAccessToken = (user) =>
  jwt.sign({ userId: String(user.id) }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '15m',
  });

// Only the hash is stored, so a leaked database gives no usable tokens
const setRefreshCookie = async (res, user) => {
  const token = crypto.randomBytes(48).toString('base64url');
  await RefreshToken.create({
    user_id: user.id,
    token_hash: hashToken(token),
    expires_at: new Date(Date.now() + REFRESH_LIFETIME_MS),
  });
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: REFRESH_LIFETIME_MS,
  });
};

const clearRefreshCookie = (res) => res.clearCookie(COOKIE_NAME, cookieOptions);

module.exports = {
  COOKIE_NAME,
  hashToken,
  createAccessToken,
  setRefreshCookie,
  clearRefreshCookie,
};
