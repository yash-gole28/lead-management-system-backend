import mongoose, { type ClientSession } from 'mongoose';
import { env } from './env.js';
export async function connectDB() {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    console.log('MongoDB connected');
}
// Explicit opt-out for standalone MongoDB. Atlas uses atomic transactions.
export async function withTransaction<T>(work: (session?: ClientSession) => Promise<T>): Promise<T> {
    if (!env.MONGODB_TRANSACTIONS)
        return work();
    return mongoose.connection.transaction(session => work(session));
}
