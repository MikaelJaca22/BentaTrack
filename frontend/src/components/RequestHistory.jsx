import { formatDateTime } from '../config.js';
import Button from './Button.jsx';

// Map each event to the role that performs it so the User column always
// matches the person responsible for that status.
const OWNER_EVENT_TYPES = new Set(['created', 'resent', 'discrepancy', 'completed']);
const SUPPLIER_EVENT_TYPES = new Set(['accepted', 'declined', 'delivered']);

const STATUS_LABELS = {
  pending: 'Pending',
  created: 'Created',
  accepted: 'Accepted',
  declined: 'Declined',
  delivered: 'Delivered',
  discrepancy: 'Discrepancy',
  completed: 'Completed',
  resent: 'Resent',
};

function statusLabel(type) {
  if (!type) return '—';
  return (
    STATUS_LABELS[type] ||
    `${type.charAt(0).toUpperCase()}${type.slice(1).replace(/_/g, ' ')}`
  );
}

function actorFor(data, event) {
  if (OWNER_EVENT_TYPES.has(event.eventType)) return data.storeOwner.name;
  if (SUPPLIER_EVENT_TYPES.has(event.eventType)) return data.supplier.name;
  return event.actorName || '—';
}

function buildRows(data) {
  const events = Array.isArray(data.events) ? data.events : [];
  const byType = new Map();

  events.forEach((event, index) => {
    const type = event.eventType || `unknown-${index}`;
    // Keep a single row per status (the latest occurrence) so repeated
    // deliveries or retries do not duplicate Created/Accepted/Delivered/Completed.
    if (byType.has(type)) byType.delete(type);
    byType.set(type, {
      key: `event-${event.id ?? index}`,
      type,
      createdAt: event.createdAt,
      order: index,
      date: formatDateTime(event.createdAt),
      user: actorFor(data, event),
      status: statusLabel(event.eventType),
      message: event.message || '—',
    });
  });

  if (!byType.has('created')) {
    byType.set('created', {
      key: 'event-created',
      type: 'created',
      createdAt: data.createdAt,
      order: -1,
      date: formatDateTime(data.createdAt),
      user: data.storeOwner.name,
      status: 'Created',
      message: 'Restock request created',
    });
  }

  return Array.from(byType.values())
    .sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) {
        return aTime - bTime;
      }
      return a.order - b.order;
    })
    .map(({ key, date, user, status, message }) => ({ key, date, user, status, message }));
}

export default function RequestHistory({ data, actions = [], showTitle = true }) {
  const rows = buildRows(data);

  return (
    <div className="glass border rounded-xl overflow-hidden">
      <div className="px-4 pt-3">
        {showTitle ? <p className="text-xs font-medium text-black">History</p> : null}
        <div
          className={`${
            showTitle ? 'mt-1.5' : ''
          } flex flex-wrap gap-x-4 gap-y-1 pb-2.5 text-xs text-gray600`}
        >
          <span>
            <span className="font-medium text-black">Store Owner:</span> {data.storeOwner.name}
          </span>
          <span>
            <span className="font-medium text-black">Supplier:</span> {data.supplier.name}
          </span>
          {data.note ? (
            <span>
              <span className="font-medium text-black">Note:</span> {data.note}
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex border-t border-gray200">
        <div
          className={`overflow-x-auto ${
            actions.length > 0 ? 'min-w-0 flex-1' : ''
          }`}
        >
          <table
            className={`w-full table-fixed text-sm ${
              actions.length > 0 ? 'min-w-[600px]' : 'min-w-[640px]'
            }`}
          >
            <thead>
              <tr className="border-b border-gray200 text-left text-xs text-black">
                <th className="w-[190px] px-4 py-2 font-semibold whitespace-nowrap">Date</th>
                <th className="w-[160px] px-4 py-2 font-semibold whitespace-nowrap">User</th>
                <th className="w-[125px] px-4 py-2 font-semibold whitespace-nowrap">Status</th>
                <th className="px-4 py-2 font-semibold whitespace-nowrap">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray200">
              {rows.map((row) => (
                <tr key={row.key} className="align-top hover:bg-white/40">
                  <td className="px-4 py-2.5 text-xs leading-snug text-black whitespace-nowrap">
                    {row.date}
                  </td>
                  <td className="px-4 py-2.5 text-sm leading-snug text-black break-words">
                    {row.user}
                  </td>
                  <td className="px-4 py-2.5 text-sm font-medium leading-snug text-black break-words">
                    {row.status}
                  </td>
                  <td className="px-4 py-2.5 text-xs leading-snug text-black break-words">
                    {row.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {actions.length > 0 ? (
          <div className="w-[260px] shrink-0 border-l border-gray200">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray200 text-left text-xs text-black">
                  <th className="px-4 py-2 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray200">
                {actions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <tr key={action.key}>
                      <td className="px-4 py-2.5">
                        <Button
                          variant={action.variant}
                          icon={Icon}
                          tinted={action.tinted}
                          onClick={action.onClick}
                          disabled={action.disabled}
                          className="w-full"
                        >
                          {action.label}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}
