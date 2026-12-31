const { cleanEnv, str, port, num, bool, makeValidator } = require('envalid');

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
  DB_ALLOW_PUBLIC_KEY_RETRIEVAL: bool({ default: false }),
  // Number of proxies in front of the app (1 on Railway)
  TRUST_PROXY: num({ default: 0 }),
  JWT_SECRET: secret(),
  CORS_ORIGIN: str({ default: 'http://localhost:5173' }),
  COOKIE_SAMESITE: str({ default: 'lax', choices: ['lax', 'strict', 'none'] }),
});

module.exports = env;
