import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { Lead } from '../models/lead.model.js';
import type { ImportPreview, ImportResult, ImportResultRow, ParsedRow, PreviewRow } from '../types/lead-import.js';
import { parseLeadSpreadsheet } from '../utils/lead-spreadsheet.js';
import { AppError } from '../utils/app-error.js';

export const hashFile = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex');

export function markDuplicates(rows: ParsedRow[], existing: ReadonlySet<string>): PreviewRow[] {
  const seen = new Set<string>();
  return rows.map(row => {
    const duplicates: PreviewRow['duplicates'] = [];
    if (row.data) {
      const phone = row.data.phone;
      if (existing.has(phone)) duplicates.push('existing');
      if (seen.has(phone)) duplicates.push('in-file');
      seen.add(phone);
    }
    return { ...row, duplicates };
  });
}
export async function previewImport(userId: Types.ObjectId, buffer: Buffer): Promise<ImportPreview> {
  console.log("file -", buffer)
  const parsed = await parseLeadSpreadsheet(buffer);
  const phones = [...new Set(parsed.flatMap(row => row.data ? [row.data.phone] : []))];
  const existing = phones.length ? await Lead.distinct('phone', { userId, phone: { $in: phones } }) : [];
  const rows = markDuplicates(parsed, new Set(existing));
  const valid = rows.filter(row => row.data).length;
  return { fileHash: hashFile(buffer), total: rows.length, valid, invalid: rows.length - valid, duplicate: rows.filter(row => row.duplicates.length).length, rows };
}

// Mongoose 8 maps bulk write error indexes back to the input array. Do not expose raw DB errors.
function failedIndexes(error: unknown): Set<number> {
  if (typeof error !== 'object' || error === null || !('writeErrors' in error) || !Array.isArray(error.writeErrors)) return new Set();
  return new Set(error.writeErrors.flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null || !('index' in entry) || typeof entry.index !== 'number' || !Number.isInteger(entry.index) || entry.index < 0) return [];
    return [entry.index];
  }));
}
export function summarizeImport(rows: ImportResultRow[]): ImportResult {
  const count = (outcome: ImportResultRow['outcome']) => rows.filter(row => row.outcome === outcome).length;
  return { total: rows.length, inserted: count('inserted'), skippedInvalid: count('invalid'), skippedDuplicate: count('duplicate'), failed: count('failed'), unknown: count('unknown'), rows: rows.sort((a, b) => a.row - b.row) };
}
export async function confirmImport(userId: Types.ObjectId, buffer: Buffer, fileHash: string, includeDuplicates: boolean): Promise<ImportResult> {
  if (hashFile(buffer) !== fileHash) throw new AppError(409, 'The file has changed. Preview it again before importing.');
  // Never accept normalized rows from the browser. Reparse, revalidate and query current duplicates.
  const preview = await previewImport(userId, buffer);
  const outcomes: ImportResultRow[] = [];
  const candidates = preview.rows.flatMap(row => {
    const base = { row: row.row, duplicates: row.duplicates };
    if (!row.data) { outcomes.push({ ...base, outcome: 'invalid', errors: row.errors }); return []; }
    if (!includeDuplicates && row.duplicates.length) { outcomes.push({ ...base, outcome: 'duplicate', errors: [] }); return []; }
    const document = new Lead({ ...row.data, _id: new Types.ObjectId(), userId });
    const modelError = document.validateSync();
    if (modelError) {
      outcomes.push({ ...base, outcome: 'failed', errors: [{ field: 'row', message: 'Record did not pass database schema validation' }] }); return [];
    }
    return [{ base, document }];
  });
  if (!candidates.length) return summarizeImport(outcomes);

  const byId = new Set<string>();
  let failed = new Set<number>();
  let acknowledged = false;
  try {
    // Unordered bulk write deliberately allows valid records to succeed independently.
    const inserted = await Lead.insertMany(candidates.map(item => item.document), { ordered: false, throwOnValidationError: true, limit: 50 });
    for (const doc of inserted) byId.add(String(doc._id));
    acknowledged = true;
  } catch (error) {
    failed = failedIndexes(error);
    console.error('Lead import bulk write reported an error', error instanceof Error ? error.name : 'Unknown error');
    // A thrown bulk write is not proof that nothing was inserted. Reconcile by preassigned IDs.
    try {
      const persisted = await Lead.find({ userId, _id: { $in: candidates.map(item => item.document._id) } }).select('_id').read('primary').lean();
      for (const doc of persisted) byId.add(String(doc._id));
    } catch { console.error('Could not reconcile bulk import outcome'); }
  }
  candidates.forEach(({ base, document }, index) => {
    if (byId.has(String(document._id))) outcomes.push({ ...base, outcome: 'inserted', errors: [] });
    else if (failed.has(index) || acknowledged) outcomes.push({ ...base, outcome: 'failed', errors: [{ field: 'row', message: 'Database rejected this record' }] });
    else outcomes.push({ ...base, outcome: 'unknown', errors: [{ field: 'row', message: 'Insertion could not be confirmed. Review the lead list before retrying.' }] });
  });
  return summarizeImport(outcomes);
}
