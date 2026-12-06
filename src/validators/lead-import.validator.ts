import { z } from 'zod';
export const confirmSchema = z.object({ fileHash: z.string().regex(/^[a-f0-9]{64}$/), includeDuplicates: z.enum(['true', 'false']).default('false').transform(value => value === 'true') }).strict();
export const previewSchema = z.object({}).strict();
export type ConfirmImportInput = z.output<typeof confirmSchema>;
