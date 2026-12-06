import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { User } from './models/user.model.js';
import { Lead } from './models/lead.model.js';
import { Note } from './models/note.model.js';
async function start() {
    await connectDB();
    await Promise.all([User.init(), Lead.init(), Note.init()]);
    const server = app.listen(env.PORT, () => console.log(`API: http://localhost:${env.PORT}/api/v1`));
    server.on('error', async (error) => { console.error('HTTP server failed:', error.message); await mongoose.disconnect(); process.exitCode = 1; });
    let stopping = false;
    const stop = () => {
        if (stopping)
            return;
        stopping = true;
        const timer = setTimeout(() => process.exit(1), 10000).unref();
        server.close(async () => { try {
            await mongoose.disconnect();
        }
        finally {
            clearTimeout(timer);
        } });
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
}
start().catch(async (error) => { console.error('Startup failed:', error instanceof Error ? error.message : error); await mongoose.disconnect(); process.exitCode = 1; });
