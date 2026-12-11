import { colorForIcon } from '../utils/iconColors.js';

export default function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className="glass flex flex-col items-center justify-center text-center py-16 px-6 border border-dashed rounded-xl">
      {Icon ? <Icon size={32} strokeWidth={1.5} color={colorForIcon(Icon)} className="text-black mb-3" /> : null}
      <p className="text-sm font-semibold text-black">{title}</p>
      {hint ? <p className="mt-1 text-xs text-black max-w-xs">{hint}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
