import { Router } from 'express';
import { stats } from '../controllers/dashboard.controller.js';
export const dashboardRouter = Router();
dashboardRouter.get('/stats', stats);
