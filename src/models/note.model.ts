import { Schema, model } from 'mongoose';
const noteSchema = new Schema({
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', required: true, immutable: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
}, { timestamps: true, versionKey: false });
noteSchema.index({ userId: 1, leadId: 1, createdAt: -1, _id: -1 });
export const Note = model('Note', noteSchema);
