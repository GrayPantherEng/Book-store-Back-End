const { cleanEnv, str, port, bool, makeValidator } = require('envalid');

// Only load .env file in development/testing (not production)
if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config({ quiet: true });
}

const secret = makeValidator((value) => {
  if (value.length < 32) {
    throw new Error('must be at least 32 characters long');
  }
  return value;
});

// Validate and sanitize environment variables
const env = cleanEnv(process.env, {
  NODE_ENV: str({
    default: 'development',
    choices: ['development', 'test', 'production'],
  }),
  PORT: port({ default: 3000 }),
  DB_HOST: str(),
  DB_PORT: port({ default: 3306 }),
  DB_USER: str(),
  DB_PASSWORD: str(),
  DB_NAME: str(),
  DB_SSL: bool({ default: false }),
  JWT_SECRET: secret(),
  CORS_ORIGIN: str({ default: 'http://localhost:5173' }),
  COOKIE_SAMESITE: str({ default: 'lax', choices: ['lax', 'strict', 'none'] }),
});

module.exports = env;
