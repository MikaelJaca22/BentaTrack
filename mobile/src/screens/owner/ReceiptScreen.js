import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Printer, Share2 } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatMoney, formatDateTime, SYSTEM_TITLE } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import Button from '../../components/Button.js';
import ScreenScroll from '../../components/ScreenScroll.js';

function receiptHtml(data) {
  const rows = data.items
    .map(
      (i) => `<tr><td>${i.quantity} × ${i.name}</td><td style="text-align:right">${formatMoney(
        i.lineTotal
      )}</td></tr>`
    )
    .join('');
  return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>html,body{height:100%}body{font-family:'Courier New',Courier,monospace;color:#0A0A0A;padding:24px;margin:0}.wrap{max-width:320px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box}
  h1{font-size:15px;margin:0;text-align:center;letter-spacing:2px;text-transform:uppercase} .muted{color:#737373;font-size:10px;text-align:center}
  table{width:100%;border-collapse:collapse;margin-top:16px}
  td{padding:2px 0;font-size:12px}
  .tot{font-weight:bold;font-size:14px} hr{border:none;border-top:1px dashed #999;margin:12px 0}</style></head>
  <body>
    <div class="wrap">
    <h1>BentaTrack</h1>
    <div class="muted">${SYSTEM_TITLE}</div>
    <hr/>
    <div>Store: ${data.store.name}</div>
    <div>Receipt: ${data.sale.receiptNo}</div>
    <div>Date: ${formatDateTime(data.sale.createdAt)}</div>
    <table>${rows}</table>
    <hr/>
    <table>
      <tr class="tot"><td>Total</td><td style="text-align:right">${formatMoney(data.sale.total)}</td></tr>
      <tr><td>Tendered</td><td style="text-align:right">${formatMoney(data.sale.amountTendered)}</td></tr>
      <tr><td>Change</td><td style="text-align:right">${formatMoney(data.sale.changeDue)}</td></tr>
      <tr><td>Payment</td><td style="text-align:right">${data.sale.paymentMethod}</td></tr>
    </table>
    <p class="muted">*** Thank you! ***</p>
    </div>
  </body></html>`;
}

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

  async function printOrShare(share) {
    if (!data) return;
    setBusy(true);
    try {
      if (share) {
        const { uri } = await Print.printToFileAsync({ html: receiptHtml(data) });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
        } else {
          toast.info('Sharing not available on this device');
        }
      } else {
        await Print.printAsync({ html: receiptHtml(data) });
      }
    } catch (e) {
      toast.error('Could not print/share the receipt');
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
        <Button variant="secondary" icon={Printer} onPress={() => printOrShare(false)} disabled={busy}>
          Print
        </Button>
        <Button variant="ghost" icon={Share2} onPress={() => printOrShare(true)} disabled={busy}>
          Share
        </Button>
      </View>

      <View
        className="w-full self-center border border-gray200 bg-white p-4"
        style={{ maxWidth: 320 }}
      >
        <View className="items-center border-b border-dashed border-gray400 pb-3">
          <Text className="text-sm font-bold tracking-widest text-ink">BentaTrack</Text>
          <Text className="mt-1 text-center text-[10px] text-gray600">{SYSTEM_TITLE}</Text>
        </View>

        {[
          ['Store', data.store.name],
          ['Receipt', data.sale.receiptNo],
          ['Date', formatDateTime(data.sale.createdAt)],
        ].map(([label, value]) => (
          <View key={label} className="flex-row items-start py-1">
            <Text style={{ width: 84 }} className="text-xs text-gray600">
              {label}
            </Text>
            <Text className="min-w-0 flex-1 text-xs text-ink">{value}</Text>
          </View>
        ))}

        <View className="my-3 border-y border-dashed border-gray400 py-3">
          <View className="flex-row items-center border-b border-dashed border-gray400 pb-2">
            <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Item</Text>
            <Text style={{ width: 36 }} className="text-right text-xs font-semibold text-gray600">
              Qty
            </Text>
            <Text style={{ width: 76 }} className="text-right text-xs font-semibold text-gray600">
              Unit
            </Text>
            <Text style={{ width: 80 }} className="text-right text-xs font-semibold text-gray600">
              Amount
            </Text>
          </View>
          {data.items.map((i) => (
            <View key={String(i.id)} className="flex-row items-center py-1.5">
              <Text className="min-w-0 flex-1 pr-2 text-xs text-ink" numberOfLines={2}>
                {i.name}
              </Text>
              <Text style={{ width: 36 }} className="text-right text-xs text-ink">
                {i.quantity}
              </Text>
              <Text style={{ width: 76 }} className="text-right text-xs text-gray600">
                {formatMoney(i.unitPrice)}
              </Text>
              <Text style={{ width: 80 }} className="text-right text-xs text-ink">
                {formatMoney(i.lineTotal)}
              </Text>
            </View>
          ))}
        </View>

        {[
          ['Total', formatMoney(data.sale.total), true],
          ['Tendered', formatMoney(data.sale.amountTendered), false],
          ['Change', formatMoney(data.sale.changeDue), false],
          ['Payment', data.sale.paymentMethod, false],
        ].map(([label, value, bold]) => (
          <View key={label} className="flex-row items-start py-1">
            <Text style={{ width: 84 }} className={bold ? 'text-sm font-bold text-ink' : 'text-xs text-gray600'}>
              {label}
            </Text>
            <Text className={bold ? 'min-w-0 flex-1 text-sm font-bold text-ink' : 'min-w-0 flex-1 text-xs text-ink'}>
              {value}
            </Text>
          </View>
        ))}

        <Text selectable className="mt-3 border-t border-dashed border-gray400 pt-3 text-center text-[11px] text-gray600">
          Thank you! (long-press to copy this receipt)
        </Text>
      </View>
    </ScreenScroll>
  );
}

