import type { FilterQuery, InferSchemaType, Types } from 'mongoose';
import { Lead } from '../models/lead.model.js';
import { Note } from '../models/note.model.js';
import { withTransaction } from '../config/db.js';
import type { CreateLead, UpdateLead, ListFilters } from '../validators/lead.validator.js';
import type { LeadStatus } from '../constants/lead.js';
import { AppError } from '../utils/app-error.js';
import { escapeRegex } from '../utils/search.js';
const fields = '_id name phone email budget location propertyType source status createdAt updatedAt';
export async function listLeads(userId: Types.ObjectId, filters: ListFilters) {
    const query: FilterQuery<InferSchemaType<typeof Lead.schema>> = { userId };
    if (filters.status)
        query.status = filters.status;
    if (filters.source)
        query.source = filters.source;
    if (filters.search) {
        const pattern = new RegExp(escapeRegex(filters.search), 'i');
        query.$or = [{ name: pattern }, { phone: pattern }];
    }
    const direction = filters.sortOrder === 'asc' ? 1 : -1;
    const [items, total] = await Promise.all([
        Lead.find(query).select(fields).sort({ [filters.sortBy]: direction, _id: direction }).skip((filters.page - 1) * filters.limit).limit(filters.limit).lean(),
        Lead.countDocuments(query),
    ]);
    return { items, pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) } };
}
export async function createLead(userId: Types.ObjectId, input: CreateLead) {
    const lead = await Lead.create({ ...input, userId, status: 'New' });
    return getLead(userId, lead.id);
}
export async function getLead(userId: Types.ObjectId, id: string) {
    const lead = await Lead.findOne({ _id: id, userId }).select(fields).lean();
    if (!lead)
        throw new AppError(404, 'Lead not found');
    return lead;
}
export async function updateLead(userId: Types.ObjectId, id: string, input: UpdateLead | {
    status: LeadStatus;
}) {
    const lead = await Lead.findOneAndUpdate({ _id: id, userId }, { $set: input }, { new: true, runValidators: true }).select(fields).lean();
    if (!lead)
        throw new AppError(404, 'Lead not found');
    return lead;
}
export async function deleteLead(userId: Types.ObjectId, id: string) {
    return withTransaction(async (session) => {
        const result = await Lead.deleteOne({ _id: id, userId }, { session });
        if (!result.deletedCount)
            throw new AppError(404, 'Lead not found');
        await Note.deleteMany({ leadId: id, userId }, { session });
        return { id };
    });
}
