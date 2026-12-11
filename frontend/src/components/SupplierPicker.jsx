import { Check } from 'lucide-react';

// Linked-supplier picker as a table (Supplier / Username / check mark).
// Used by the create-request and resend flows in the request section,
// replacing the plain dropdown so supplier information is shown tabularly.
export default function SupplierPicker({ suppliers, value, onChange }) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray200">
      <div className="overflow-x-auto max-h-56 overflow-y-auto">
        <table className="w-full min-w-[360px] text-sm">
          <thead>
            <tr className="border-b border-gray200 text-left text-xs text-black">
              <th className="px-3 py-2 font-semibold">Supplier</th>
              <th className="px-3 py-2 font-semibold">Username</th>
              <th className="px-3 py-2">
                <span className="sr-only">Selected</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray200">
            {suppliers.map((s) => {
              const selected = value === String(s.id);
              return (
                <tr
                  key={s.id}
                  onClick={() => onChange(String(s.id))}
                  className={`cursor-pointer hover:bg-white/40 ${selected ? 'bg-white/50' : ''}`}
                >
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onChange(String(s.id))}
                      aria-pressed={selected}
                      className={`text-black text-left ${selected ? 'font-semibold' : ''}`}
                    >
                      {s.name}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-xs text-black whitespace-nowrap">@{s.username}</td>
                  <td className="px-3 py-2 text-right text-black">
                    {selected ? (
                      <>
                        <span className="sr-only">Selected</span>
                        <span aria-hidden="true" className="inline-flex justify-end">
                          <Check size={16} strokeWidth={2.5}  color="#16A34A" />
                        </span>
                      </>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
