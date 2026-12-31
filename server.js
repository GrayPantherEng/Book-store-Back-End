const env = require('./config/env');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const Logger = require('./config/logger');
const morganMiddleware = require('./config/morgan');
const { sequelize } = require('./models');
const { fail } = require('./utils/responses');
const { AVATAR_DIR, AVATAR_URL } = require('./utils/avatar');

const app = express();

// Behind a proxy, read the visitor's address so limits apply per person
app.set('trust proxy', env.TRUST_PROXY);

app.use(morganMiddleware);
app.use(cors({ origin: env.CORS_ORIGIN.split(','), credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

require('./config/swagger')(app);

// Public profile pictures
app.use(
  AVATAR_URL,
  express.static(AVATAR_DIR, {
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  }),
);

// Lets the host check that the server is up
app.get('/api/health', (req, res) => res.json({ success: true }));

// Slows down password guessing
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Try again later.' },
});
app.use(['/api/auth/login', '/api/auth/register'], authLimiter);

app.use('/api/auth', require('./routes/userSignup'));
app.use('/api/auth', require('./routes/userLogin'));
app.use('/api', require('./routes/userManagement'));

// Handle 404 routes (before the error handler)
app.use((req, res) =>
  fail(res, 404, `The route ${req.method} ${req.path} does not exist.`),
);

// Global error handling middleware (Express needs all four arguments)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return fail(res, 422, 'Request body is not valid JSON.');
  }
  if (err.name === 'MulterError') {
    return fail(res, 422, 'Validation failed.', {
      avatar:
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Image must be 2MB or smaller.'
          : 'Send one image in the "avatar" field.',
    });
  }
  if (err.status && err.status < 500) {
    return fail(res, err.status, err.message);
  }
  Logger.error(`Unhandled error on ${req.method} ${req.path}: ${err.message}`, {
    stack: err.stack,
  });
  return fail(res, 500, 'Something went wrong.');
});

// Do not listen when the app is loaded by tests
if (require.main === module) {
  app.listen(env.PORT, async () => {
    Logger.info(`Server is running on port ${env.PORT}`);
    try {
      await sequelize.authenticate();
      Logger.info('Database connection established successfully');
    } catch (err) {
      Logger.error(`Database connection failed: ${err.message}`);
    }
  });
}

module.exports = app;
