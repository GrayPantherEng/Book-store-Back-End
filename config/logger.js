const winston = require('winston');
const path = require('path');

const logLevels = { error: 0, warn: 1, info: 2, http: 3, debug: 4 };

winston.addColors({
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
});

const level = () => {
  const env = process.env.NODE_ENV || 'development';
  if (env === 'development') return 'debug';
  return env === 'production' ? 'info' : 'error';
};

const timestamp = winston.format.timestamp({
  format: 'YYYY-MM-DD HH:mm:ss:ms',
});

const consoleFormat = winston.format.combine(
  timestamp,
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) =>
      `${info.timestamp} ${info.level}: ${info.message}${info.stack ? `\n${info.stack}` : ''}`,
  ),
);

const fileFormat = winston.format.combine(
  timestamp,
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

const file = (name, options = {}) =>
  new winston.transports.File({
    filename: path.join(__dirname, '../logs', name),
    format: fileFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    ...options,
  });

const Logger = winston.createLogger({
  level: level(),
  levels: logLevels,
  transports: [
    new winston.transports.Console({ format: consoleFormat }),
    file('error.log', { level: 'error' }),
    file('combined.log'),
  ],
  exceptionHandlers: [file('exceptions.log')],
  rejectionHandlers: [file('rejections.log')],
});

module.exports = Logger;
