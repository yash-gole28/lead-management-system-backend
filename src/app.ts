import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { demoUser } from './middlewares/demo-user.js';
import { errorHandler, notFound } from './middlewares/error.js';
import { leadRouter } from './routes/lead.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { success } from './utils/response.js';
import { AppError } from './utils/app-error.js';
const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin(origin, callback) { callback(null, !origin || env.CLIENT_ORIGIN.includes(origin)); } }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/v1', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.get('/api/v1/health', (_req, res) => {
    if (mongoose.connection.readyState !== 1)
        throw new AppError(503, 'Database unavailable');
    success(res, 'API ready', { database: 'connected', timestamp: new Date().toISOString() });
});
app.use('/api/v1/leads', demoUser, leadRouter);
app.use('/api/v1/dashboard', demoUser, dashboardRouter);
app.use(notFound);
app.use(errorHandler);
export default app;
