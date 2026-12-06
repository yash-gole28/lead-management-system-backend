import type { Request, Response } from 'express';
import type { ConfirmImportInput } from '../validators/lead-import.validator.js';
import { currentUserId } from '../middlewares/demo-user.js';
import { XLSX_MIME } from '../constants/lead-import.js';
import { createImportTemplate } from '../utils/lead-spreadsheet.js';
import { previewImport, confirmImport } from '../services/lead-import.service.js';
import { AppError } from '../utils/app-error.js';
import { success } from '../utils/response.js';

function fileBuffer(req: Request) {
  if (!req.file) throw new AppError(400, 'Select an Excel file');
  return req.file.buffer;
}
export async function template(_req: Request, res: Response) {
  const buffer = await createImportTemplate();
  res.type(XLSX_MIME).attachment('lead-import-template.xlsx').send(buffer);
}
export async function preview(req: Request, res: Response) {
  success(res, 'Import preview ready', await previewImport(currentUserId(req), fileBuffer(req)));
}
export async function confirm(req: Request, res: Response) {
  const input: ConfirmImportInput = res.locals.body;
  success(res, 'Import processed', await confirmImport(currentUserId(req), fileBuffer(req), input.fileHash, input.includeDuplicates));
}
