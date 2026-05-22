import { useEffect, useRef, useState } from 'react';
import { X, Camera } from 'lucide-react';

interface Props {
  onScan: (value: string) => void;
  onClose: () => void;
}

export default function CameraScanner({ onScan, onClose }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<InstanceType<typeof import('html5-qrcode')['Html5Qrcode']> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let mounted = true;

    const startScanner = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (!mounted || !containerRef.current) return;

        const scanner = new Html5Qrcode('camera-scanner-container');
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 150 } },
          (decodedText) => {
            if (mounted) {
              onScan(decodedText);
              onClose();
            }
          },
          undefined
        );
        if (mounted) setStarted(true);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Camera access denied or not available');
        }
      }
    };

    startScanner();

    return () => {
      mounted = false;
      if (scannerRef.current && started) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-white rounded-2xl overflow-hidden w-full max-w-sm shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-indigo-600" />
            <span className="font-semibold">Scan Barcode</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div className="p-6 text-center">
            <Camera className="h-12 w-12 mx-auto mb-3 text-gray-300" />
            <p className="text-sm text-red-500 mb-1">Camera unavailable</p>
            <p className="text-xs text-gray-400">{error}</p>
          </div>
        ) : (
          <div id="camera-scanner-container" ref={containerRef} className="w-full aspect-video bg-black" />
        )}

        <div className="px-4 py-3 text-center text-xs text-gray-400">
          Point the camera at a barcode or QR code
        </div>
      </div>
    </div>
  );
}
