const express = require('express');
const { authRouter, setAuthUser } = require('./routes/authRouter.js');
const orderRouter = require('./routes/orderRouter.js');
const franchiseRouter = require('./routes/franchiseRouter.js');
const userRouter = require('./routes/userRouter.js');
const version = require('./version.json');
const config = require('./config.js');
const metrics = require('./metrics.js');
const logger = require('./logger.js');
const { StatusCodeError } = require('./endpointHelper.js');

const app = express();
app.use(logger.httpLogger);
app.use(metrics.requestTracker);
app.use(express.json());
app.use(setAuthUser);

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  next();
});

const apiRouter = express.Router();
app.use('/api', apiRouter);
apiRouter.use('/auth', metrics.trackRouter, authRouter);
apiRouter.use('/user', metrics.trackRouter, userRouter);
apiRouter.use('/order', metrics.trackRouter, orderRouter);
apiRouter.use('/franchise', metrics.trackRouter, franchiseRouter);

apiRouter.use('/docs', (req, res) => {
  res.json({
    version: version.version,
    endpoints: [...authRouter.docs, ...userRouter.docs, ...orderRouter.docs, ...franchiseRouter.docs],
    config: { factory: config.factory.url, db: config.db.connection.host },
  });
});

app.get('/', (req, res) => {
  res.json({
    message: 'welcome to JWT Pizza',
    version: version.version,
  });
});

app.use('*', (req, res) => {
  res.status(404).json({
    message: 'unknown endpoint',
  });
});

// Default error handler for all exceptions and errors.
app.use((err, req, res, next) => {
  logger.unhandledErrorLogger(err, { method: req.method, path: req.originalUrl.split('?')[0] });
  if (res.headersSent) return next(err);
  const statusCode = err.statusCode ?? 500;
  const message = statusCode >= 500 && !(err instanceof StatusCodeError) ? 'Internal server error' : err.message;
  res.status(statusCode).json({ message });
});

module.exports = app;
