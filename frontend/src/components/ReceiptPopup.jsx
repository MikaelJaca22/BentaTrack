import { useEffect } from 'react';
import { X, MonitorDown } from 'lucide-react';
import Button from './Button.jsx';
import ReceiptCard from './ReceiptCard.jsx';

// Receipt popup opened from the post-sale "View Receipt" button, anchored on
// the right side below the top bar like the notifications popup instead of a
// centred modal.
export default function ReceiptPopup({ open, onClose, data }) {
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !data) return null;

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Receipt"
        className="glass-strong fixed z-50 flex max-h-[calc(100vh-6rem)] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border"
        style={{ top: '4.5rem', right: '1rem' }}
      >
        <div className="glass-strong flex shrink-0 items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-semibold text-black">Receipt</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-black hover:bg-gray100"
          >
            <X size={16} strokeWidth={1.5}  color="#475569" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <ReceiptCard data={data} />
        </div>
        <div className="glass-strong flex shrink-0 justify-end border-t px-4 py-3">
          <Button variant="secondary" icon={MonitorDown} onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>
    </>
  );
}
