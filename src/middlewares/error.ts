import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/app-error.js';
export const notFound: RequestHandler = (_req, _res, next) => next(new AppError(404, 'Route not found'));
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) {
        next(error);
        return;
    }
    if (error instanceof AppError) {
        res.status(error.statusCode).json({ success: false, message: error.message, ...(error.errors ? { errors: error.errors } : {}) });
        return;
    }
    if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
        res.status(400).json({ success: false, message: 'Invalid database input' });
        return;
    }
    if (typeof error === 'object' && error !== null) {
        if ('type' in error && error.type === 'entity.parse.failed') {
            res.status(400).json({ success: false, message: 'Malformed JSON' });
            return;
        }
        if ('type' in error && error.type === 'entity.too.large') {
            res.status(413).json({ success: false, message: 'Request body too large' });
            return;
        }
        if ('code' in error && error.code === 11000) {
            res.status(409).json({ success: false, message: 'Duplicate record' });
            return;
        }
    }
    console.error('Unhandled API error', error instanceof Error ? error.name : 'Unknown error');
    res.status(500).json({ success: false, message: 'Internal server error' });
};
