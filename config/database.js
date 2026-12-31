const { Sequelize } = require('sequelize');
const env = require('./env');
const settings = require('./config')[env.NODE_ENV];

const sequelize = new Sequelize(
  settings.database,
  settings.username,
  settings.password,
  {
    host: settings.host,
    port: settings.port,
    dialect: settings.dialect,
    dialectOptions: settings.dialectOptions,
    // Queries are not logged: they contain password and token hashes
    logging: false,
    // utf8mb4 stores Arabic text and emoji correctly
    define: { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
  },
);

module.exports = sequelize;
