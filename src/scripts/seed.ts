import mongoose, { Types } from 'mongoose';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import { Lead } from '../models/lead.model.js';
import { Note } from '../models/note.model.js';
import { PROPERTY_TYPES, SOURCES, STATUSES } from '../constants/lead.js';
import { createHash } from 'node:crypto';
const names = ['Aarav Demo', 'Meera Sample', 'Rohan Example', 'Isha Demo', 'Kabir Sample', 'Anaya Example', 'Dev Demo', 'Siya Sample', 'Neel Example', 'Tara Demo', 'Vihaan Sample', 'Mira Example', 'Aditya Demo', 'Riya Sample', 'Arjun Example', 'Nisha Demo', 'Kunal Sample', 'Diya Example', 'Om Demo', 'Aditi Sample', 'Reyansh Example', 'Avni Demo', 'Sahil Sample', 'Pari Example'];
const locations = ['Vashi', 'Kharghar', 'Nerul', 'Panvel', 'Airoli', 'Thane', 'Seawoods', 'Ulwe'];
const idFor = (key: string) => new Types.ObjectId(createHash('sha256').update(key).digest('hex').slice(0, 24));
async function seed() {
    await connectDB();
    await Promise.all([User.init(), Lead.init(), Note.init()]);
    const user = await User.findOneAndUpdate({ email: env.DEMO_USER_EMAIL }, { $setOnInsert: { name: 'Demo Agent', email: env.DEMO_USER_EMAIL } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    if (!user)
        throw new Error('Could not create demo user');
    const now = Date.now();
    let inserted = 0;
    for (let i = 0; i < names.length; i++) {
        const _id = idFor(`${user.id}:lead:${i}`);
        const date = new Date(now - (names.length - i) * 86400000);
        const result = await Lead.updateOne({ _id, userId: user._id }, { $setOnInsert: {
                name: names[i], phone: `600000${String(i + 1).padStart(4, '0')}`, email: `lead${i + 1}@example.invalid`,
                budget: 2500000 + ((i * 17) % 28) * 250000, location: locations[i % locations.length], propertyType: PROPERTY_TYPES[i % PROPERTY_TYPES.length],
                source: SOURCES[i % SOURCES.length], status: STATUSES[[0, 1, 0, 2, 1, 3][i % 6]], createdAt: date, updatedAt: date,
            } }, { upsert: true, timestamps: false, runValidators: true });
        inserted += result.upsertedCount;
        if (i % 2 === 0) {
            await Note.updateOne({ _id: idFor(`${user.id}:note:${i}`), userId: user._id }, { $setOnInsert: { leadId: _id, content: 'Demo note: discussed property preferences and budget. Follow up after reviewing suitable options.', createdAt: date, updatedAt: date } }, { upsert: true, timestamps: false, runValidators: true });
        }
    }
    console.log(`Seed complete: ${inserted} leads inserted; ${names.length} sample lead IDs ensured. Existing edits preserved.`);
}
seed().catch(error => { console.error('Seed failed:', error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => mongoose.disconnect());
