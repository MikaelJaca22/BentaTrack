import { View, Text } from 'react-native';
import { X, AlertTriangle } from 'lucide-react-native';
import { GLASS } from '../theme.js';
import { colorForIcon } from '../utils/iconColors.js';

// Monochrome glass badges matching the web app: a translucent white field with
// a black / grey outline, never a solid fill.
const map = {
  pending: { border: '#000000', text: 'text-black', icon: null, fg: '#000000', width: 1 },
  accepted: { border: GLASS.border, text: 'text-black', icon: null, fg: '#000000', width: 1 },
  delivered: { border: '#000000', text: 'text-black', icon: null, fg: '#000000', width: 1 },
  completed: { border: '#000000', text: 'text-black', icon: null, fg: '#000000', width: 1 },
  declined: { border: '#A3A3A3', text: 'text-gray600', icon: X, fg: '#525252', width: 1 },
  discrepancy: { border: '#000000', text: 'text-black', icon: AlertTriangle, fg: '#000000', width: 2 },
  low: { border: '#000000', text: 'text-black', icon: AlertTriangle, fg: '#000000', width: 2 },
  default: { border: '#D4D4D4', text: 'text-black', icon: null, fg: '#000000', width: 1 },
};

const labels = {
  pending: 'Pending',
  accepted: 'Accepted',
  delivered: 'Delivered',
  completed: 'Completed',
  declined: 'Declined',
  discrepancy: 'Discrepancy',
};

export default function Badge({ status = 'pending', children }) {
  const s = map[status] || map.default;
  const Icon = s.icon;

  return (
    <View
      className="flex-row items-center gap-1 rounded-xl px-2.5 py-1"
      style={{
        backgroundColor: GLASS.backgroundField,
        borderColor: s.border,
        borderWidth: s.width,
      }}
    >
      {Icon ? <Icon size={12} color={colorForIcon(Icon, s.fg)} strokeWidth={2.2} /> : null}
      <Text className={`text-xs font-medium ${s.text}`}>
        {children || labels[status] || status}
      </Text>
    </View>
  );
}
