import { X, AlertTriangle } from 'lucide-react';

// Status badges use the system accent (primary) and danger colors.
const styles = {
  pending: 'glass-field text-primary border border-primary',
  accepted: 'glass-field text-primary border',
  delivered: 'glass-field text-black border border-black',
  completed: 'glass-field text-black border border-black',
  declined: 'glass-field text-black border border-gray400',
  discrepancy: 'glass-field text-black border-2 border-danger',
  low: 'glass-field text-black border-2 border-danger',
  default: 'glass-field text-primary border border-gray300',
};

const labels = {
  pending: 'Pending',
  accepted: 'Accepted',
  delivered: 'Delivered',
  completed: 'Completed',
  declined: 'Declined',
  discrepancy: 'Discrepancy',
};

export default function Badge({ status = 'default', children }) {
  const cls = styles[status] || styles.default;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium ${cls}`}
    >
      {status === 'declined' ? <X size={12} strokeWidth={2.5}  color="#475569" /> : null}
      {status === 'discrepancy' ? (
        <AlertTriangle size={12} strokeWidth={2.5}  color="#D97706" />
      ) : null}
      {children || labels[status] || status}
    </span>
  );
}
