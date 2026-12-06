import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from '../utils/app-error.js';
type Schemas = Partial<Record<'body' | 'params' | 'query', ZodTypeAny>>;
// Express 5 req.query is a getter; store parsed values in res.locals.
export function validate(schemas: Schemas): RequestHandler {
    return (req, res, next) => {
        for (const key of ['params', 'query', 'body'] as const) {
            const schema = schemas[key];
            if (!schema)
                continue;
            const result = schema.safeParse(req[key]);
            if (!result.success)
                throw new AppError(400, 'Validation failed', result.error.issues.map(i => ({ field: i.path.join('.') || key, message: i.message })));
            res.locals[key] = result.data;
        }
        next();
    };
}
