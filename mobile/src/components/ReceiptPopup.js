import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Printer, X } from 'lucide-react-native';
import { useToast } from './Toast.js';
import Button from './Button.js';
import ReceiptDetails from './ReceiptDetails.js';
import { printReceipt } from '../utils/receipt.js';

// Receipt popup opened from the post-sale "View Receipt" button, anchored at
// the top-right below the header like the notifications popup instead of a
// bottom sheet.
export default function ReceiptPopup({ visible, onClose, data }) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [printing, setPrinting] = useState(false);

  async function handlePrint() {
    if (!data) return;
    setPrinting(true);
    try {
      await printReceipt(data);
    } catch (e) {
      toast.error('Could not print the receipt');
    } finally {
      setPrinting(false);
    }
  }

  return (
    <Modal
      visible={!!visible && !!data}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.35)',
          justifyContent: 'flex-start',
          alignItems: 'flex-end',
          paddingTop: insets.top + 70,
          paddingRight: 12,
        }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close receipt"
        />
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#D4D4D4',
            width: Math.min(360, windowWidth - 24),
            maxHeight: '82%',
            paddingHorizontal: 16,
            paddingTop: 14,
            paddingBottom: 20,
          }}
        >
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-base font-semibold text-ink">Receipt</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={6}
              className="rounded-lg p-2 active:bg-white/50"
            >
              <X size={18} color="#475569" strokeWidth={1.5}  />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1 }}
          >
            {data ? <ReceiptDetails data={data} /> : null}
          </ScrollView>

          <View style={{ paddingTop: 12 }}>
            <Button
              variant="secondary"
              icon={Printer}
              onPress={handlePrint}
              disabled={printing}
            >
              {printing ? 'Printing…' : 'Print'}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
