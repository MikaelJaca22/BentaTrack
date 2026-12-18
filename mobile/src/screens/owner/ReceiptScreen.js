import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Printer } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { useToast } from '../../components/Toast.js';
import Button from '../../components/Button.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import ReceiptDetails from '../../components/ReceiptDetails.js';
import { printReceipt as printReceiptHtml } from '../../utils/receipt.js';

export default function ReceiptScreen({ route }) {
  const toast = useToast();
  const id = route.params.id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    client
      .get(`/sales/${id}`)
      .then((res) => setData(res.data))
      .catch((e) => toast.error(extractError(e).message))
      .finally(() => setLoading(false));
  }, [id]);

  async function printReceipt() {
    if (!data) return;
    setBusy(true);
    try {
      await printReceiptHtml(data);
    } catch (e) {
      toast.error('Could not print the receipt');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color="#000000" />
      </View>
    );
  }
  if (!data) return null;

  return (
    <ScreenScroll>
      <View className="mb-3 flex-row justify-end gap-2">
        <Button variant="secondary" icon={Printer} onPress={printReceipt} disabled={busy}>
          Print
        </Button>
      </View>

      <ReceiptDetails data={data} />
    </ScreenScroll>
  );
}
