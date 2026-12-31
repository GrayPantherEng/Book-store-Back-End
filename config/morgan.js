const morgan = require('morgan');
const Logger = require('./logger');

morgan.token('user', (req) => (req.user ? `user:${req.user.id}` : 'anonymous'));

const morganMiddleware = morgan(
  ':method :url :status :res[content-length] - :response-time ms :user',
  {
    stream: { write: (message) => Logger.http(message.trim()) },
    skip: () => process.env.NODE_ENV === 'test',
  },
);

module.exports = morganMiddleware;
