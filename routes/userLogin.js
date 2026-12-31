const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, RefreshToken } = require('../models');
const Logger = require('../config/logger');
const { fail, validationFailed, toUserData } = require('../utils/responses');
const {
  COOKIE_NAME,
  hashToken,
  createAccessToken,
  setRefreshCookie,
  clearRefreshCookie,
} = require('../utils/tokens');

// Compared when the email is unknown, so both failures take the same time
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

router.post('/login', async (req, res, next) => {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || typeof password !== 'string') {
    return validationFailed(res, {
      ...(typeof email !== 'string' && { email: 'Email is required.' }),
      ...(typeof password !== 'string' && {
        password: 'Password is required.',
      }),
    });
  }

  try {
    const user = await User.findOne({
      where: { email: email.trim().toLowerCase() },
    });
    const matches = await bcrypt.compare(
      password,
      user ? user.password_hash : DUMMY_HASH,
    );
    if (!user || !matches) {
      Logger.warn('Login failed: invalid credentials');
      return fail(res, 401, 'Invalid credentials.');
    }
    if (!user.is_active) return fail(res, 403, 'This account is blocked.');

    await setRefreshCookie(res, user);
    Logger.info(`User logged in: ${user.id}`);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token: createAccessToken(user),
      user_data: toUserData(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return fail(res, 401, 'No refresh token.');

  try {
    const stored = await RefreshToken.findOne({
      where: { token_hash: hashToken(token) },
      include: User,
    });

    // Each refresh token works once. The conditional update makes sure
    // two requests cannot both use it.
    const [used] = stored
      ? await RefreshToken.update(
          { revoked_at: new Date() },
          {
            where: {
              id: stored.id,
              revoked_at: null,
              expires_at: { [Op.gt]: new Date() },
            },
          },
        )
      : [0];

    if (!used) {
      clearRefreshCookie(res);
      return fail(res, 401, 'Invalid or expired refresh token.');
    }
    if (!stored.User.is_active) {
      clearRefreshCookie(res);
      return fail(res, 403, 'This account is blocked.');
    }

    await setRefreshCookie(res, stored.User);

    return res.status(200).json({
      success: true,
      message: 'Token refreshed.',
      token: createAccessToken(stored.User),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  const token = req.cookies[COOKIE_NAME];

  try {
    if (token) {
      await RefreshToken.update(
        { revoked_at: new Date() },
        { where: { token_hash: hashToken(token), revoked_at: null } },
      );
    }
    clearRefreshCookie(res);
    return res
      .status(200)
      .json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
