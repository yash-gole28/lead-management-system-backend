import 'dotenv/config';
import { z } from 'zod';
const schema = z.object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173').transform(s => s.split(',').map(x => x.trim()).filter(Boolean)).refine(xs => xs.length > 0 && xs.every(x => { try {
        const u = new URL(x);
        return ['http:', 'https:'].includes(u.protocol) && u.origin === x;
    }
    catch {
        return false;
    } }), 'Use comma-separated HTTP(S) origins without trailing slashes'),
    MONGODB_URI: z.string().min(1, 'Set MONGODB_URI in server/.env').refine(s => /^mongodb(?:\+srv)?:\/\//.test(s), 'Expected a MongoDB URI'),
    DEMO_USER_EMAIL: z.string().email().default('demo@realestate.example').transform(s => s.toLowerCase()),
    MONGODB_TRANSACTIONS: z.enum(['true', 'false']).default('true').transform(s => s === 'true'),
});
const parsed = schema.safeParse(process.env);
if (!parsed.success)
    throw new Error(`Invalid environment: ${parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
export const env = parsed.data;
