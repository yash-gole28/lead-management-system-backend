import { Schema, model } from 'mongoose';
import { PROPERTY_TYPES, SOURCES, STATUSES } from '../constants/lead.js';
const leadSchema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, match: /^[6-9]\d{9}$/ },
    email: { type: String, trim: true, lowercase: true, default: '' },
    budget: { type: Number, required: true, min: 1, max: 1e12 },
    location: { type: String, required: true, trim: true, maxlength: 150 },
    propertyType: { type: String, enum: PROPERTY_TYPES, required: true },
    source: { type: String, enum: SOURCES, required: true },
    status: { type: String, enum: STATUSES, default: 'New', required: true },
}, { timestamps: true, versionKey: false });
leadSchema.index({ userId: 1, createdAt: -1, _id: -1 });
leadSchema.index({ userId: 1, budget: 1, _id: 1 });
leadSchema.index({ userId: 1, status: 1 });
leadSchema.index({ userId: 1, source: 1 });
// Non-unique: the business rules explicitly allow duplicate phone numbers.
leadSchema.index({ userId: 1, phone: 1 });
export const Lead = model('Lead', leadSchema);
