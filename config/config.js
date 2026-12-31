// Database settings shared by the app and sequelize-cli
const env = require('./env');

const isLocal = ['localhost', '127.0.0.1'].includes(env.DB_HOST);

const settings = {
  username: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  host: env.DB_HOST,
  port: env.DB_PORT,
  dialect: 'mysql',
  dialectOptions: {
    // MySQL 8 password login needs this without TLS. Only safe on this machine
    // or on a host's private network.
    ...((isLocal || env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL) && {
      allowPublicKeyRetrieval: true,
    }),
    // A database on another machine should be reached over TLS
    ...(env.DB_SSL && { ssl: { rejectUnauthorized: true } }),
  },
};

module.exports = {
  development: settings,
  test: settings,
  production: settings,
};
