import * as XLSX from 'xlsx';
import Papa from 'papaparse';

export type ImportRow = Record<string, string>;

export const importFromFile = (file: File): Promise<ImportRow[]> => {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file provided'));

    const ext = file.name.split('.').pop()?.toLowerCase();
    const MAX_SIZE = 10 * 1024 * 1024;

    if (file.size > MAX_SIZE) {
      return reject(new Error('File is too large. Maximum size is 10 MB.'));
    }

    if (ext === 'csv') {
      Papa.parse<ImportRow>(file, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (h) => h.trim(),
        transform: (v) => v.trim(),
        complete: (results) => resolve(results.data),
        error: (err) => reject(new Error(err.message)),
      });
    } else if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target!.result as ArrayBuffer);
          const wb = XLSX.read(data, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const json = XLSX.utils.sheet_to_json<ImportRow>(ws, { defval: '', raw: false });
          resolve(json);
        } catch (err) {
          reject(new Error('Failed to read Excel file: ' + (err as Error).message));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    } else if (ext === 'json') {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target!.result as string);
          resolve(Array.isArray(parsed) ? parsed : [parsed]);
        } catch {
          reject(new Error('Invalid JSON file'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    } else {
      reject(new Error(`Unsupported file type: .${ext ?? 'unknown'}. Use CSV, Excel (.xlsx/.xls), or JSON.`));
    }
  });
};

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export const validateImportRows = (
  data: ImportRow[],
  requiredFields: string[]
): ValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!data || data.length === 0) {
    return { valid: false, errors: ['The file is empty.'], warnings };
  }

  const fileColumns = Object.keys(data[0]).map((k) => k.toLowerCase().trim());

  for (const field of requiredFields) {
    const normalised = field.toLowerCase().replace(/[\s_-]/g, '');
    const found = fileColumns.some(
      (col) => col === field.toLowerCase() || col.replace(/[\s_-]/g, '') === normalised
    );
    if (!found) {
      errors.push(`Required column "${field}" not found. Columns in file: ${fileColumns.join(', ')}`);
    }
  }

  if (errors.length > 0) return { valid: false, errors, warnings };

  data.forEach((row, idx) => {
    const rowNum = idx + 2;
    for (const field of requiredFields) {
      const entry = Object.entries(row).find(
        ([k]) => k.toLowerCase().trim() === field.toLowerCase()
      );
      if (!entry || String(entry[1]).trim() === '') {
        errors.push(`Row ${rowNum}: "${field}" is required but empty.`);
      }
    }
  });

  if (data.length > 1000) {
    warnings.push(`Large import: ${data.length} rows. This may take a moment.`);
  }

  return { valid: errors.length === 0, errors, warnings };
};
