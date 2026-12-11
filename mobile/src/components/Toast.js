import { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import { GLASS } from '../theme.js';

const ToastContext = createContext(null);
let nextId = 1;

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const TYPE_COLORS = {
  success: '#16A34A',
  error: '#DC2626',
  info: '#2563EB',
};

export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setMsg(null);
  }, []);

  const show = useCallback((message, type = 'info') => {
    const id = nextId++;
    setMsg({ id, message, type });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 3500);
  }, []);

  const toast = {
    success: (m) => show(m, 'success'),
    error: (m) => show(m, 'error'),
    info: (m) => show(m, 'info'),
  };

  const Icon = msg ? ICONS[msg.type] || Info : Info;

  return (
    <ToastContext.Provider value={toast}>
      <View className="flex-1">
        {children}
        {msg ? (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: insets.bottom + 76,
              alignItems: 'center',
              paddingHorizontal: 16,
            }}
          >
            <Pressable
              onPress={dismiss}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={{
                width: '100%',
                maxWidth: width >= 600 ? 420 : undefined,
                backgroundColor: GLASS.backgroundStrong,
                borderColor: '#000000',
                borderWidth: 1,
                shadowColor: GLASS.shadow,
                shadowOpacity: 1,
                shadowRadius: 20,
                shadowOffset: { width: 0, height: 6 },
                elevation: 6,
              }}
              className="flex-row items-center gap-2.5 rounded-xl px-4 py-3"
            >
              <Icon size={16} color={TYPE_COLORS[msg.type] || '#2563EB'} strokeWidth={1.5} />
              <Text className="flex-1 text-sm text-ink">{msg.message}</Text>
              <X size={14} color="#475569" strokeWidth={1.5}  />
            </Pressable>
          </View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
