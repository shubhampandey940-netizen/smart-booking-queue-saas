import React, { useEffect, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Copy, Download, Printer, QrCode, X } from 'lucide-react';
import { getBrandColor, hexToRgba } from '../api';

export default function QRModal({ isOpen, onClose, business }) {
  const canvasWrapRef = useRef(null);
  const [copied, setCopied] = React.useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const bookingUrl = `${window.location.origin}/`;
  const brandColor = getBrandColor(business);

  const handleDownload = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `${(business?.business_type || 'smartqueue')}-booking-qr.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          className="no-print absolute right-4 top-4 rounded-full bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center">
          <div
            className="no-print mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: hexToRgba(brandColor, 0.12),
              color: brandColor,
            }}
          >
            <QrCode className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">
            Scan to Book &amp; Get Live Token
          </h3>
          <p className="mt-1 text-sm font-bold" style={{ color: brandColor }}>
            {business?.business_name || 'SmartQueue Portal'}
          </p>
          {business?.business_type_label && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {business.business_type_label}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Place this QR poster at your reception desk, gate, or billing counter.
          </p>
        </div>

        <div
          ref={canvasWrapRef}
          className="mt-5 flex flex-col items-center rounded-2xl border-2 border-dashed bg-slate-50 p-6"
          style={{ borderColor: hexToRgba(brandColor, 0.35) }}
        >
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <QRCodeCanvas
              value={bookingUrl}
              size={210}
              bgColor="#ffffff"
              fgColor="#0f172a"
              level="H"
              includeMargin={false}
            />
          </div>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Instant Mobile Booking · Zero App Install
          </p>
          <p className="mt-1 max-w-full truncate font-mono text-[11px] text-slate-400">
            {bookingUrl}
          </p>
        </div>

        <div className="no-print mt-5 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            style={{ backgroundColor: brandColor }}
            className="flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-white transition hover:opacity-95"
          >
            <Download className="h-4 w-4" />
            Download
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Copy className="h-4 w-4" />
            {copied ? 'Copied!' : 'Copy URL'}
          </button>
        </div>
      </div>
    </div>
  );
}
