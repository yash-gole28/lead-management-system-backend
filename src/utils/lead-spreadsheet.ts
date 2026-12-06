import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import { IMPORT_FIELDS, IMPORT_MAX_ROWS, IMPORT_MAX_BYTES, type ImportField } from '../constants/lead-import.js';
import { PROPERTY_TYPES, SOURCES } from '../constants/lead.js';
import { createLeadSchema } from '../validators/lead.validator.js';
import type { ImportIssue, ParsedRow } from '../types/lead-import.js';
import { AppError } from './app-error.js';
import { checkXlsxArchive } from './xlsx-guard.js';

const HEADERS: Record<ImportField, string> = { name: 'Name', phone: 'Phone', email: 'Email', budget: 'Budget', location: 'Location', propertyType: 'Property Type', source: 'Source' };
const headerKey = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, '');
const aliases = new Map<string, ImportField>(IMPORT_FIELDS.map(f => [headerKey(HEADERS[f]), f]));
aliases.set('phonenumber', 'phone'); aliases.set('leadsource', 'source');

export async function createImportTemplate() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Leads', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = IMPORT_FIELDS.map(field => ({ header: HEADERS[field], key: field, width: field === 'email' ? 32 : field === 'name' || field === 'location' ? 25 : 20 }));
  sheet.getColumn('phone').numFmt = '@';
  sheet.getColumn('budget').numFmt = '0.00';
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2856C7' } };
  header.height = 24;
  // No sample records: downloading the template cannot accidentally import examples.
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function isBlank(cell: XLSX.CellObject | undefined): boolean {
  if (!cell) return true;
  if (cell.f !== undefined || cell.F !== undefined) return false;
  return cell.t === 'z' || (cell.t === 's' && typeof cell.v === 'string' && !cell.v.trim());
}

function plain(cell: XLSX.CellObject | undefined): string | number | undefined {
  if (isBlank(cell)) return '';
  if (!cell || cell.f !== undefined || cell.F !== undefined) return undefined;
  if (cell.t === 's' && typeof cell.v === 'string') return cell.v.trim();
  if (cell.t === 'n' && typeof cell.v === 'number' && Number.isFinite(cell.v)) return cell.v;
  return undefined; // Reject dates, booleans, errors, and formulas, including cached results.
}
export function normalizePhone(value: string | number): string {
  if (typeof value === 'number' && (!Number.isSafeInteger(value) || value < 0)) return String(value);
  if (String(value).trim().startsWith('-')) return String(value);
  const compact = String(value).trim().replace(/[\s()-]/g, '');
  if (/^\+91\d{10}$/.test(compact)) return compact.slice(3);
  if (/^91\d{10}$/.test(compact)) return compact.slice(2);
  return compact;
}
export function normalizeBudget(value: string | number): number {
  if (typeof value === 'number') return value;
  const text = value.trim().replace(/^₹\s*/, '').replace(/^INR\s+/i, '');
  // Plain decimals, western grouping, or Indian grouping. No scientific notation in text.
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(text)) return NaN;
  return Number(text.replace(/,/g, ''));
}
function canonical(value: string, options: readonly string[]) {
  const key = (v: string) => v.toLowerCase().replace(/\s+/g, '');
  return options.find(option => key(option) === key(value)) ?? value;
}

export async function parseLeadSpreadsheet(buffer: Buffer): Promise<ParsedRow[]> {
  if (buffer.length > IMPORT_MAX_BYTES) throw new AppError(413, 'File must be 5 MB or smaller');
  await checkXlsxArchive(buffer);
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: 'buffer',
      dense: false,
      cellDates: true,
      cellFormula: true,
      sheetStubs: true,
      cellHTML: false,
      cellText: false,
      WTF: true,
    });
  } catch (error: unknown) {
    // Log only the error class, not uploaded customer values.
    console.error('Excel workbook parsing failed:', error instanceof Error ? error.name : 'Unknown error');
    throw new AppError(400, 'Could not read the Excel workbook');
  }
  if (workbook.SheetNames.length !== 1) throw new AppError(400, 'Use a workbook with exactly one worksheet');
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new AppError(400, 'Could not read the Excel workbook');

  // Iterate actual cells rather than the declared rectangular range. This keeps
  // sparse workbooks with large gaps from triggering huge empty-cell loops.
  const cellsByRow = new Map<number, Map<number, XLSX.CellObject>>();
  for (const [address, value] of Object.entries(sheet)) {
    if (!/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(address)) continue;
    const cell = value as XLSX.CellObject;
    if (isBlank(cell)) continue;
    const { r, c } = XLSX.utils.decode_cell(address);
    if (r >= 1048576 || c >= 16384) throw new AppError(400, 'Invalid worksheet cell address');
    let row = cellsByRow.get(r + 1);
    if (!row) {
      row = new Map();
      cellsByRow.set(r + 1, row);
      if (cellsByRow.size - (cellsByRow.has(1) ? 1 : 0) > IMPORT_MAX_ROWS) {
        throw new AppError(413, 'A maximum of 1,000 non-empty records is allowed');
      }
    }
    row.set(c + 1, cell);
  }

  const positions = new Map<ImportField, number>();
  for (const [column, cell] of cellsByRow.get(1) ?? []) {
    const value = plain(cell);
    const field = typeof value === 'string' ? aliases.get(headerKey(value)) : undefined;
    if (!field) throw new AppError(400, `Unexpected header in column ${column}. Use the provided template.`);
    if (positions.has(field)) throw new AppError(400, `Duplicate header: ${HEADERS[field]}`);
    positions.set(field, column);
  }
  const missing = IMPORT_FIELDS.filter(field => !positions.has(field));
  if (missing.length) throw new AppError(400, `Missing columns: ${missing.map(f => HEADERS[f]).join(', ')}`);
  const allowed = new Set(positions.values());
  const rows: ParsedRow[] = [];
  for (const [rowNumber, row] of [...cellsByRow.entries()].sort(([a], [b]) => a - b)) {
    if (rowNumber === 1) continue;
    const errors: ImportIssue[] = [];
    if ([...row.keys()].some(column => !allowed.has(column))) {
      errors.push({ field: 'row', message: 'Unexpected data outside the template columns' });
    }
    const values = {} as Record<ImportField, string | number>;
    for (const field of IMPORT_FIELDS) {
      const v = plain(row.get(positions.get(field)!));
      if (v === undefined || (typeof v === 'number' && field !== 'phone' && field !== 'budget')) {
        errors.push({ field, message: 'Use a plain text value or a valid number for phone/budget; formulas and dates are not accepted' });
        values[field] = '';
      } else values[field] = v;
    }
    const normalized = {
      name: String(values.name), phone: normalizePhone(values.phone), email: String(values.email).toLowerCase(),
      budget: normalizeBudget(values.budget), location: String(values.location),
      propertyType: canonical(String(values.propertyType), PROPERTY_TYPES), source: canonical(String(values.source), SOURCES),
    };
    const parsed = createLeadSchema.safeParse(normalized);
    if (!parsed.success) for (const issue of parsed.error.issues) {
      const field = issue.path.join('.');
      if (!errors.some(e => e.field === field)) errors.push({ field, message: field === 'budget' && Number.isNaN(normalized.budget) ? 'Enter a numeric budget' : issue.message });
    }
    rows.push({ row: rowNumber, name: normalized.name.slice(0, 100), phone: normalized.phone.slice(0, 32), errors, ...(parsed.success && !errors.length ? { data: parsed.data } : {}) });
  }
  if (!rows.length) throw new AppError(400, 'Workbook contains no lead records');
  return rows;
}
