const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const Logger = require('../config/logger');
const { fail } = require('../utils/responses');

const auth = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    return fail(res, 401, 'No token provided.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    Logger.warn(`Authentication failed: ${err.message}`);
    return fail(res, 401, 'Invalid or expired token.');
  }

  try {
    // Read the user every time so blocking and role changes apply at once
    const user = await User.findByPk(decoded.userId);
    if (!user) return fail(res, 401, 'User not found.');
    if (!user.is_active) return fail(res, 403, 'This account is blocked.');

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

// What each role is allowed to act as
const ROLE_ACCESS = {
  student: ['student'],
  teacher: ['teacher', 'student'],
  admin: ['admin', 'teacher', 'student'],
};

// Use after auth: router.post('/x', auth, requireRole('teacher'), handler)
const requireRole = (role) => (req, res, next) =>
  ROLE_ACCESS[req.user.role]?.includes(role)
    ? next()
    : fail(res, 403, 'You do not have access to this resource.');

module.exports = { auth, requireRole };
