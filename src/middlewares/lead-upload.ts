import multer from 'multer';
import type { RequestHandler } from 'express';
import { extname } from 'node:path';
import { IMPORT_MAX_BYTES } from '../constants/lead-import.js';
import { AppError } from '../utils/app-error.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMPORT_MAX_BYTES + 1, files: 1, fields: 2, parts: 4, fieldSize: 128, fieldNameSize: 40 },
  fileFilter(_req, file, callback) {
    if (extname(file.originalname).toLowerCase() !== '.xlsx') { callback(new AppError(400, 'Only .xlsx files are supported')); return; }
    callback(null, true);
  },
}).single('file');

export const leadUpload: RequestHandler = (req, res, next) => {
  if (!req.is('multipart/form-data')) { next(new AppError(415, 'Send a multipart/form-data request')); return; }
  upload(req, res, error => {
    if (error instanceof multer.MulterError) { next(new AppError(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400, error.code === 'LIMIT_FILE_SIZE' ? 'File must be 5 MB or smaller' : 'Invalid upload: send one Excel file and supported fields')); return; }
    if (error) { next(error instanceof AppError ? error : new AppError(400, 'Malformed file upload')); return; }
    if (!req.file?.size) { next(new AppError(400, 'Select a non-empty Excel file')); return; }
    if (req.file.size > IMPORT_MAX_BYTES) { next(new AppError(413, 'File must be 5 MB or smaller')); return; }
    next();
  });
};
