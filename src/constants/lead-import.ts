export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 1000;
export const IMPORT_FIELDS = ['name', 'phone', 'email', 'budget', 'location', 'propertyType', 'source'] as const;
export type ImportField = typeof IMPORT_FIELDS[number];
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
