import { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown } from 'lucide-react';
import { downloadFromApi } from '../lib/download';
import toast from 'react-hot-toast';

export interface ExportFormat {
  key: string;
  label: string;
  ext: string;
  endpoint?: string;
}

const DEFAULT_FORMATS: ExportFormat[] = [
  { key: 'excel', label: 'Excel (.xlsx)', ext: 'xlsx' },
  { key: 'csv', label: 'CSV (.csv)', ext: 'csv' },
];

interface ExportButtonProps {
  endpoint: string;
  filename: string;
  formats?: ExportFormat[];
  params?: Record<string, string | undefined>;
  disabled?: boolean;
  className?: string;
}

export default function ExportButton({
  endpoint,
  filename,
  formats = DEFAULT_FORMATS,
  params = {},
  disabled = false,
  className = '',
}: ExportButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleExport = async (fmt: ExportFormat) => {
    setOpen(false);
    setLoading(true);
    try {
      const ep = fmt.endpoint ?? endpoint;
      await downloadFromApi(ep, { ...params, format: fmt.key }, filename, fmt.ext);
    } catch (err) {
      toast.error('Export failed: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button
        onClick={() => !disabled && !loading && setOpen((v) => !v)}
        disabled={disabled || loading}
        className="flex items-center gap-2 px-4 py-2 border rounded-xl text-sm hover:bg-gray-50 disabled:opacity-50"
      >
        <Download className="h-4 w-4" />
        {loading ? 'Exporting…' : 'Export'}
        <ChevronDown className="h-3 w-3 text-gray-400" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white border rounded-xl shadow-lg z-50 min-w-[160px] overflow-hidden">
          <p className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider border-b">
            Format
          </p>
          {formats.map((fmt) => (
            <button
              key={fmt.key}
              onClick={() => handleExport(fmt)}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 text-gray-700"
            >
              {fmt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
