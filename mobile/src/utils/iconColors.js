// Semantic colors for Lucide icons, keyed by icon component name (both the
// names this codebase imports and Lucide's newer canonical displayNames,
// e.g. AlertTriangle -> TriangleAlert). Green = sales/success/add, amber =
// warnings/low stock, red = delete/errors, blue = info/files/actions,
// violet = restock/pending/notifications, teal = inventory/home/people,
// slate = neutral utility (navigation, close, sort). Mirrors the web app's
// frontend/src/utils/iconColors.js.
export const ICON_COLORS = {
  AlertCircle: '#D97706',
  CircleAlert: '#D97706',
  AlertTriangle: '#D97706',
  TriangleAlert: '#D97706',
  ArchiveRestore: '#16A34A',
  ArrowLeft: '#475569',
  ArrowRight: '#475569',
  ArrowUpDown: '#475569',
  ArrowUpFromLine: '#7C3AED',
  AtSign: '#2563EB',
  BarChart3: '#2563EB',
  ChartColumn: '#2563EB',
  Bell: '#7C3AED',
  BellDot: '#7C3AED',
  Box: '#0F766E',
  Check: '#16A34A',
  CheckCheck: '#16A34A',
  CheckCircle2: '#16A34A',
  CircleCheckBig: '#16A34A',
  CircleCheck: '#16A34A',
  ChevronDown: '#475569',
  ChevronRight: '#475569',
  Copy: '#2563EB',
  CreditCard: '#16A34A',
  Download: '#2563EB',
  Eye: '#2563EB',
  EyeOff: '#2563EB',
  FileClock: '#475569',
  FileDown: '#2563EB',
  History: '#475569',
  House: '#0F766E',
  ImageOff: '#475569',
  Images: '#0F766E',
  Inbox: '#2563EB',
  Info: '#2563EB',
  LayoutDashboard: '#0F766E',
  Link2: '#2563EB',
  Lock: '#475569',
  LogIn: '#16A34A',
  LogOut: '#475569',
  Mail: '#2563EB',
  Minus: '#DC2626',
  MonitorDown: '#2563EB',
  MoreHorizontal: '#475569',
  Ellipsis: '#475569',
  Package: '#0F766E',
  Pencil: '#2563EB',
  PieChart: '#2563EB',
  Plus: '#16A34A',
  Printer: '#2563EB',
  Receipt: '#16A34A',
  RefreshCw: '#7C3AED',
  RotateCcw: '#16A34A',
  Search: '#2563EB',
  Share: '#2563EB',
  Share2: '#2563EB',
  ShoppingCart: '#16A34A',
  SlidersHorizontal: '#0F766E',
  SquarePen: '#2563EB',
  SquarePlus: '#16A34A',
  Store: '#0F766E',
  Tag: '#2563EB',
  Trash: '#DC2626',
  Trash2: '#DC2626',
  Truck: '#7C3AED',
  User: '#0F766E',
  UserPlus: '#2563EB',
  Users: '#0F766E',
  UsersRound: '#0F766E',
  X: '#475569',
};

// Color for an icon component received as a prop (generic renderers such as
// Button/EmptyState/Input), falling back when the icon is unknown.
export function colorForIcon(Icon, fallback) {
  const name = Icon?.displayName || Icon?.name;
  if (!name) return fallback;
  return (
    ICON_COLORS[name] ??
    (name.endsWith('Icon') ? ICON_COLORS[name.slice(0, -4)] : undefined) ??
    fallback
  );
}

// Tailwind tint classes for action buttons colored to match their icon.
// `surface` goes on the button, `text` on its label.
const ICON_TONES = {
  '#D97706': {
    tint: 'border border-amber-600 bg-amber-50',
    surface: 'border border-amber-600 bg-amber-50 hover:bg-amber-100 active:bg-amber-100',
    text: 'text-amber-700',
    background: '#FFFBEB',
  },
  '#16A34A': {
    tint: 'border border-green-600 bg-green-50',
    surface: 'border border-green-600 bg-green-50 hover:bg-green-100 active:bg-green-100',
    text: 'text-green-700',
    background: '#F0FDF4',
  },
  '#475569': {
    tint: 'border border-slate-500 bg-slate-50',
    surface: 'border border-slate-500 bg-slate-50 hover:bg-slate-100 active:bg-slate-100',
    text: 'text-slate-700',
    background: '#F8FAFC',
  },
  '#7C3AED': {
    tint: 'border border-violet-600 bg-violet-50',
    surface: 'border border-violet-600 bg-violet-50 hover:bg-violet-100 active:bg-violet-100',
    text: 'text-violet-700',
    background: '#F5F3FF',
  },
  '#2563EB': {
    tint: 'border border-blue-600 bg-blue-50',
    surface: 'border border-blue-600 bg-blue-50 hover:bg-blue-100 active:bg-blue-100',
    text: 'text-blue-700',
    background: '#EFF6FF',
  },
  '#0F766E': {
    tint: 'border border-teal-700 bg-teal-50',
    surface: 'border border-teal-700 bg-teal-50 hover:bg-teal-100 active:bg-teal-100',
    text: 'text-teal-700',
    background: '#F0FDFA',
  },
  '#DC2626': {
    tint: 'border border-red-600 bg-red-50',
    surface: 'border border-red-600 bg-red-50 hover:bg-red-100 active:bg-red-100',
    text: 'text-red-700',
    background: '#FEF2F2',
  },
};

export function toneForIcon(Icon) {
  return ICON_TONES[colorForIcon(Icon)] || null;
}

// Light tints filled inside the icon outline for the dashboard stat cards
// (owner: sales/low-stock/quick-action/pending; supplier: pending/
// accepted/awaiting-verify), matching each icon's stroke color above.
export const ICON_FILLS = {
  AlertTriangle: '#FEF3C7',
  TriangleAlert: '#FEF3C7',
  ArrowUpFromLine: '#EDE9FE',
  CheckCircle2: '#DCFCE7',
  CircleCheckBig: '#DCFCE7',
  CircleCheck: '#DCFCE7',
  CreditCard: '#DCFCE7',
  Inbox: '#DBEAFE',
  Mail: '#DBEAFE',
  ShoppingCart: '#DCFCE7',
  Tag: '#DBEAFE',
  Truck: '#EDE9FE',
};

export function fillForIcon(Icon, fallback = 'none') {
  const name = Icon?.displayName || Icon?.name;
  if (!name) return fallback;
  return (
    ICON_FILLS[name] ??
    (name.endsWith('Icon') ? ICON_FILLS[name.slice(0, -4)] : undefined) ??
    fallback
  );
}
