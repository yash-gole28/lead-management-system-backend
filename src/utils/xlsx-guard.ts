import yauzl from 'yauzl';
import { AppError } from './app-error.js';

// XLSX is ZIP-compressed XML. Bound decompression before handing it to ExcelJS.
const MAX_EXPANDED = 20 * 1024 * 1024;
const MAX_ENTRIES = 150;
export function checkXlsxArchive(buffer: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true, validateEntrySizes: true, autoClose: true, strictFileNames: true }, (error, zip) => {
      if (error || !zip) { reject(new AppError(400, 'Invalid or corrupted Excel workbook')); return; }
      let settled = false;
      let expanded = 0;
      let declared = 0;
      const names = new Set<string>();
      const fail = (message: string, status = 400) => {
        if (settled) return;
        settled = true;
        zip.close();
        reject(new AppError(status, message));
      };
      zip.on('error', () => fail('Invalid or corrupted Excel workbook'));
      if (zip.entryCount > MAX_ENTRIES) { fail('Workbook contains too many archive entries', 413); return; }
      zip.on('entry', entry => {
        if (settled) return;
        const name = entry.fileName;
        if (names.has(name) || /(?:vbaProject|externalLinks\/)/i.test(name) || (entry.generalPurposeBitFlag & 1)) {
          fail('Encrypted, macro-enabled, externally linked or malformed workbooks are not supported'); return;
        }
        names.add(name);
        declared += entry.uncompressedSize;
        if (declared > MAX_EXPANDED) { fail('Expanded workbook is too large', 413); return; }
        if (name.endsWith('/')) { zip.readEntry(); return; }
        zip.openReadStream(entry, (streamError, stream) => {
          if (settled) { stream?.destroy(); return; }
          if (streamError || !stream) { fail('Invalid or corrupted Excel workbook'); return; }
          stream.on('error', () => fail('Invalid or corrupted Excel workbook'));
          stream.on('data', (chunk: Buffer) => {
            expanded += chunk.length;
            if (expanded > MAX_EXPANDED) { stream.destroy(); fail('Expanded workbook is too large', 413); }
          });
          stream.on('end', () => { if (!settled) zip.readEntry(); });
        });
      });
      zip.on('end', () => {
        if (settled) return;
        if (!names.has('[Content_Types].xml') || !names.has('xl/workbook.xml')) { fail('File is not a supported XLSX workbook'); return; }
        settled = true;
        resolve();
      });
      zip.readEntry();
    });
  });
}
