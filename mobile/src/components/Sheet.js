import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  Text,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import GlassSurface from './GlassSurface.js';

// Responsive glass bottom sheet / dialog. Phones get a bottom sheet that grows
// to fit its content; tablets get a centred dialog with a capped width. The
// body scrolls while the title and action footer stay put.
export default function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
  footerClassName = '',
  contentContainerStyle,
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isTablet = width >= 600;
  const maxHeight = Math.round(height * (isTablet ? 0.84 : 0.92));

  return (
    <Modal
      visible={!!visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}
      >
        <View
          style={[
            styles.fill,
            {
              justifyContent: isTablet ? 'center' : 'flex-end',
              backgroundColor: 'rgba(0, 0, 0, 0.22)',
              padding: isTablet ? 24 : 0,
            },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

          <GlassSurface
            variant="strong"
            blurred
            intensity={60}
            rounded={isTablet ? 'rounded-2xl' : 'rounded-t-2xl'}
            className="w-full"
            style={{
              width: '100%',
              maxWidth: isTablet ? 560 : undefined,
              alignSelf: 'center',
              maxHeight,
            }}
          >
            <View style={{ maxHeight }}>
              {title ? (
                <View className="flex-row items-center justify-between border-b border-white/60 px-5 py-4">
                  <Text className="mr-3 flex-1 text-base font-semibold text-ink">{title}</Text>
                  <Pressable
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    className="items-center justify-center rounded-lg p-2 active:bg-white/40"
                  >
                    <X size={18} color="#475569"  />
                  </Pressable>
                </View>
              ) : null}

              <ScrollView
                style={{ flexShrink: 1 }}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[
                  {
                    padding: 20,
                    paddingBottom: footer ? 20 : Math.max(insets.bottom, 20),
                  },
                  contentContainerStyle,
                ]}
              >
                {children}
              </ScrollView>

              {footer ? (
                <View
                  style={{ paddingBottom: isTablet ? 16 : Math.max(insets.bottom, 16) }}
                  className={`flex-row gap-2 border-t border-white/60 px-5 pt-4 ${footerClassName}`}
                >
                  {footer}
                </View>
              ) : null}
            </View>
          </GlassSurface>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
