import type { Request, Response, NextFunction } from 'express';
import { User } from '../models/user.model.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';
// Server-controlled identity, not real authentication. Never accept userId from clients.
export async function demoUser(req: Request, _res: Response, next: NextFunction) {
    const user = await User.findOne({ email: env.DEMO_USER_EMAIL }).select('_id').lean();
    if (!user)
        throw new AppError(503, 'Demo user not found. Run npm run seed in server.');
    req.currentUser = { id: user._id };
    next();
}
export function currentUserId(req: Request) {
    if (!req.currentUser)
        throw new AppError(401, 'Current user unavailable');
    return req.currentUser.id;
}
