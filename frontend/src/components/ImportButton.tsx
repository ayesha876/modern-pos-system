import { useState, useRef } from 'react';
import { Upload, CheckCircle, X } from 'lucide-react';
import { importFromFile, validateImportRows, type ImportRow } from '../utils/importUtils';

interface ImportButtonProps {
  onImport: (data: ImportRow[]) => Promise<void>;
  requiredFields?: string[];
  entityName?: string;
  disabled?: boolean;
}

export default function ImportButton({
  onImport,
  requiredFields = [],
  entityName = 'records',
  disabled = false,
}: ImportButtonProps) {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{ data: ImportRow[]; filename: string } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setLoading(true);
    setErrors([]);
    setWarnings([]);
    setPreview(null);

    try {
      const data = await importFromFile(file);
      const validation = validateImportRows(data, requiredFields);

      if (!validation.valid) {
        setErrors(validation.errors);
        return;
      }

      setWarnings(validation.warnings);
      setPreview({ data, filename: file.name });
    } catch (err) {
      setErrors([(err as Error).message]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setLoading(true);
    try {
      await onImport(preview.data);
      setPreview(null);
      setErrors([]);
      setWarnings([]);
    } catch (err) {
      setErrors([(err as Error).message]);
    } finally {
      setLoading(false);
    }
  };

  const previewCols = Object.keys(preview?.data[0] ?? {});

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => fileRef.current?.click()}
          disabled={disabled || loading}
          className="flex items-center gap-2 px-4 py-2 border rounded-xl text-sm hover:bg-gray-50 disabled:opacity-50"
        >
          <Upload className="h-4 w-4" />
          {loading ? 'Reading…' : 'Import'}
        </button>
        <span className="text-xs text-gray-400">CSV, Excel, JSON</span>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xls,.json"
          onChange={handleFile}
          className="hidden"
        />
      </div>

      {errors.length > 0 && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm font-semibold text-red-700 mb-1">Import failed:</p>
          <ul className="list-disc list-inside space-y-0.5">
            {errors.map((e, i) => (
              <li key={i} className="text-xs text-red-600">{e}</li>
            ))}
          </ul>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          {warnings.map((w, i) => (
            <p key={i} className="text-xs text-amber-700">{w}</p>
          ))}
        </div>
      )}

      {preview && (
        <div className="mt-3 border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-green-50 border-b">
            <div>
              <p className="text-sm font-semibold text-green-800 flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                Ready to import {preview.data.length} {entityName}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">{preview.filename}</p>
            </div>
            <button onClick={() => setPreview(null)} className="p-1 rounded hover:bg-gray-100 text-gray-500">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="overflow-x-auto max-h-48">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  {previewCols.map((col) => (
                    <th key={col} className="px-3 py-2 text-left font-semibold text-gray-500 border-b whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.data.slice(0, 5).map((row, i) => (
                  <tr key={i} className="border-b hover:bg-gray-50">
                    {previewCols.map((col) => (
                      <td key={col} className="px-3 py-2 text-gray-700 max-w-[140px] truncate">
                        {String(row[col] ?? '').slice(0, 50)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.data.length > 5 && (
              <p className="px-3 py-2 text-xs text-gray-400 border-t">
                …and {preview.data.length - 5} more rows
              </p>
            )}
          </div>

          <div className="flex gap-2 p-3 border-t bg-gray-50">
            <button
              onClick={() => setPreview(null)}
              className="flex-1 py-2 border rounded-lg text-sm hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={loading}
              className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? 'Importing…' : `Import ${preview.data.length} Records`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
