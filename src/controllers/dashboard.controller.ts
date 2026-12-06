import type { Request, Response } from 'express';
import { currentUserId } from '../middlewares/demo-user.js';
import { dashboardStats } from '../services/dashboard.service.js';
import { success } from '../utils/response.js';
export async function stats(req: Request, res: Response) {
    success(res, 'Dashboard retrieved', await dashboardStats(currentUserId(req)));
}
