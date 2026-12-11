import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, children, footer }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose && onClose();
    }
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0 bg-primary/20"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="glass-strong relative w-full sm:max-w-lg border rounded-t-xl sm:rounded-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="glass-strong flex items-center justify-between px-5 py-4 border-b sticky top-0">
          <h2 className="text-base font-semibold text-black">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 text-black touch-target"
          >
            <X size={18} strokeWidth={1.5}  color="#475569" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer ? (
          <div className="glass-strong px-5 py-4 border-t flex justify-end gap-2 sticky bottom-0">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
