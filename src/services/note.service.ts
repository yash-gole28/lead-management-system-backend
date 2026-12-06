import type { Types } from 'mongoose';
import { Lead } from '../models/lead.model.js';
import { Note } from '../models/note.model.js';
import { getLead } from './lead.service.js';
import { withTransaction } from '../config/db.js';
import { AppError } from '../utils/app-error.js';
const projection = '_id leadId content createdAt updatedAt';
export async function listNotes(userId: Types.ObjectId, leadId: string) {
    await getLead(userId, leadId);
    return Note.find({ userId, leadId }).select(projection).sort({ createdAt: -1, _id: -1 }).lean();
}
export async function addNote(userId: Types.ObjectId, leadId: string, content: string) {
    return withTransaction(async (session) => {
        // Touch the parent to serialize note creation against concurrent deletion in Atlas.
        const parent = await Lead.findOneAndUpdate({ _id: leadId, userId }, { $currentDate: { updatedAt: true } }, { session, timestamps: false });
        if (!parent)
            throw new AppError(404, 'Lead not found');
        const note = new Note({ userId, leadId, content });
        await note.save({ session });
        return { _id: note._id, leadId: note.leadId, content: note.content, createdAt: note.createdAt, updatedAt: note.updatedAt };
    });
}
