import { z } from 'zod';
import { PROPERTY_TYPES, SOURCES, STATUSES } from '../constants/lead.js';
export const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ObjectId');
export const leadParams = z.object({ id: objectId });
export const noteParams = leadParams.extend({ noteId: objectId });
export const createLeadSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().trim().max(254).email('Enter a valid email').or(z.literal('')).optional(),
  budget: z.number().finite().min(1, 'Budget must be positive').max(1e12),
  location: z.string().trim().min(2).max(150),
  propertyType: z.enum(PROPERTY_TYPES),
  source: z.enum(SOURCES),
}).strict();
export const updateLeadSchema = createLeadSchema.partial().refine(v => Object.keys(v).length > 0, 'Provide at least one field');
export const statusSchema = z.object({ status: z.enum(STATUSES) }).strict();
export const noteSchema = z.object({ content: z.string().trim().min(1, 'Note cannot be empty').max(2000) }).strict();
const positiveInt = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1));
export const listSchema = z.object({
  search: z.string().trim().max(100).default(''),
  source: z.enum(SOURCES).optional(),
  status: z.enum(STATUSES).optional(),
  sortBy: z.enum(['createdAt', 'budget']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: positiveInt.pipe(z.number().max(1000000)).default('1'),
  limit: positiveInt.pipe(z.number().max(100)).default('10'),
}).strict();
export type CreateLead = z.infer<typeof createLeadSchema>;
export type UpdateLead = z.infer<typeof updateLeadSchema>;
export type ListFilters = z.infer<typeof listSchema>;
