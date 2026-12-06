import type { CreateLead } from '../validators/lead.validator.js';
export interface ImportIssue { field: string; message: string }
export type DuplicateReason = 'existing' | 'in-file';
export interface ParsedRow {
  row: number;
  name: string;
  phone: string;
  data?: CreateLead;
  errors: ImportIssue[];
}
export interface PreviewRow extends ParsedRow { duplicates: DuplicateReason[] }
export interface ImportPreview {
  fileHash: string;
  total: number;
  valid: number; // includes schema-valid duplicate rows
  invalid: number;
  duplicate: number; // subset of valid
  rows: PreviewRow[];
}
export type ImportOutcome = 'inserted' | 'invalid' | 'duplicate' | 'failed' | 'unknown';
export interface ImportResultRow { row: number; outcome: ImportOutcome; errors: ImportIssue[]; duplicates: DuplicateReason[] }
export interface ImportResult {
  total: number;
  inserted: number;
  skippedInvalid: number;
  skippedDuplicate: number;
  failed: number;
  unknown: number;
  rows: ImportResultRow[];
}
