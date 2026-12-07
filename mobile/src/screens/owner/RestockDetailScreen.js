import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TextInput } from 'react-native';
import { Check, AlertTriangle, RefreshCw, Clock } from 'lucide-react-native';
import client, { extractError } from '../../api/client.js';
import { formatDateTime } from '../../config.js';
import { useToast } from '../../components/Toast.js';
import Button from '../../components/Button.js';
import Badge from '../../components/Badge.js';
import ProductImage from '../../components/ProductImage.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenScroll from '../../components/ScreenScroll.js';
import Sheet from '../../components/Sheet.js';
import OnBgText from '../../components/OnBgText.js';
import { SkeletonList } from '../../components/Skeleton.js';
import { GLASS } from '../../theme.js';

const fieldStyle = {
  backgroundColor: GLASS.backgroundField,
  borderColor: GLASS.border,
};

export default function RestockDetailScreen({ route, navigation }) {
  const toast = useToast();
  const id = route.params.id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState(null); // 'verify' | 'discrepancy'
  const [received, setReceived] = useState({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const [resendOpen, setResendOpen] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [resendSupplier, setResendSupplier] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    client
      .get(`/restock/${id}`)
      .then((res) => setData(res.data))
      .catch((e) => toast.error(extractError(e).message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  function openMode(m) {
    setMode(m);
    setNote('');
    const init = {};
    data.items.forEach((it) => {
      init[it.id] = it.quantityDelivered ?? it.quantityRequested;
    });
    setReceived(init);
  }

  async function submitVerify() {
    setBusy(true);
    try {
      await client.post(`/restock/${id}/verify`, {
        items: data.items.map((it) => ({ itemId: it.id, quantityReceived: Number(received[it.id] || 0) })),
      });
      toast.success('Verified, inventory updated');
      setMode(null);
      load();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitDiscrepancy() {
    if (!note.trim()) return toast.error('A note is required');
    setBusy(true);
    try {
      await client.post(`/restock/${id}/discrepancy`, {
        items: data.items.map((it) => ({ itemId: it.id, quantityReceived: Number(received[it.id] || 0) })),
        note,
      });
      toast.success('Discrepancy reported');
      setMode(null);
      load();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function openResend() {
    try {
      const res = await client.get('/suppliers/linked');
      setSuppliers(res.data.suppliers);
      setResendSupplier('');
      setResendOpen(true);
    } catch (e) {
      toast.error(extractError(e).message);
    }
  }

  async function submitResend() {
    if (!resendSupplier) return toast.error('Choose a supplier');
    setBusy(true);
    try {
      const res = await client.post(`/restock/${id}/resend`, { supplierId: Number(resendSupplier) });
      toast.success('Request resent');
      setResendOpen(false);
      navigation.replace('RestockDetail', { id: res.data.id });
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <ScreenScroll>
        <SkeletonList rows={4} />
      </ScreenScroll>
    );
  }
  if (!data) return null;

  const canVerify = data.status === 'delivered';
  const canResend = data.status === 'declined';

  return (
    <ScreenScroll>
      <View className="mb-3 flex-row items-center gap-2">
        <OnBgText className="text-base font-semibold">Request #{data.id}</OnBgText>
        <Badge status={data.status} />
      </View>

      <GlassSurface className="mb-3 w-full">
        <View className="p-4">
          <Row label="Store Owner" value={data.storeOwner.name} />
          <Row label="Supplier" value={data.supplier.name} />
          <Row label="Created" value={formatDateTime(data.createdAt)} />
          {data.acceptedAt ? <Row label="Accepted" value={formatDateTime(data.acceptedAt)} /> : null}
          {data.note ? <Row label="Note" value={data.note} /> : null}
          {data.declineReason ? <Row label="Declined reason" value={data.declineReason} /> : null}
        </View>
      </GlassSurface>

      <GlassSurface className="mb-3 w-full">
        <Text className="px-4 pb-2 pt-3 text-xs font-medium text-gray600">Items</Text>
        {data.items.map((it, i) => (
          <View key={String(it.id)} className={`px-4 py-3 ${i > 0 ? 'border-t border-white/40' : ''}`}>
            <View className="flex-row items-start gap-3">
              <ProductImage src={it.imageUrl} alt={it.name} size={44} iconSize={16} />
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-medium text-ink">{it.name}</Text>
                <Text className="mt-1 text-xs text-gray600">
                  Req {it.quantityRequested} · Del {it.quantityDelivered ?? '—'} · Rec {it.quantityReceived ?? '—'}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </GlassSurface>

      {canVerify ? (
        <GlassSurface className="mb-3 w-full" borderColor="#000000" innerClassName="border-2">
          <View className="p-4">
            <Text className="mb-1 text-sm font-semibold text-ink">Store verifies delivery?</Text>
            <Text className="mb-3 text-xs text-gray600">
              Enter quantity received per item. If every item matches delivered, confirm. Otherwise report a discrepancy.
            </Text>
            <View className="flex-row gap-2">
              <Button icon={Check} onPress={() => openMode('verify')} className="flex-1">
                Verify
              </Button>
              <Button variant="secondary" icon={AlertTriangle} onPress={() => openMode('discrepancy')} className="flex-1">
                Discrepancy
              </Button>
            </View>
          </View>
        </GlassSurface>
      ) : null}

      {canResend ? (
        <Button variant="secondary" icon={RefreshCw} onPress={openResend} className="mb-3">
          Resend to another supplier
        </Button>
      ) : null}

      <GlassSurface className="w-full">
        <View className="p-4">
          <Text className="mb-3 text-xs font-medium text-gray600">History</Text>
          {data.events.map((e) => (
            <View key={String(e.id)} className="mb-3 flex-row gap-2">
              <Clock size={14} color="#737373" />
              <View className="min-w-0 flex-1">
                <Text className="text-sm text-ink">
                  {e.actorName} · {e.eventType}
                </Text>
                {e.message ? <Text className="text-xs text-gray500">{e.message}</Text> : null}
                <Text className="text-[11px] text-gray400">{formatDateTime(e.createdAt)}</Text>
              </View>
            </View>
          ))}
        </View>
      </GlassSurface>

      {/* Verify / Discrepancy sheet */}
      <Sheet
        visible={!!mode}
        onClose={() => setMode(null)}
        title={mode === 'verify' ? 'Verify received quantities' : 'Report discrepancy'}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onPress={() => setMode(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              className="flex-1"
              onPress={mode === 'verify' ? submitVerify : submitDiscrepancy}
              disabled={busy}
            >
              {busy ? 'Working…' : mode === 'verify' ? 'Confirm' : 'Report'}
            </Button>
          </>
        }
      >
        {data.items.map((it) => (
          <View key={String(it.id)} className="flex-row items-center justify-between py-2">
            <ProductImage src={it.imageUrl} alt={it.name} size={32} iconSize={13} />
            <View className="min-w-0 flex-1 px-2">
              <Text className="text-sm text-ink" numberOfLines={1}>
                {it.name}
              </Text>
              <Text className="text-xs text-gray600">
                Delivered: {it.quantityDelivered ?? it.quantityRequested}
              </Text>
            </View>
            <TextInput
              keyboardType="numeric"
              value={String(received[it.id] ?? 0)}
              onChangeText={(v) => setReceived((prev) => ({ ...prev, [it.id]: Number(v) }))}
              accessibilityLabel={`Received quantity for ${it.name}`}
              style={fieldStyle}
              className="w-[72px] rounded-xl border px-2 py-2 text-center text-sm text-ink"
            />
          </View>
        ))}
        {mode === 'discrepancy' ? (
          <TextInput
            multiline
            value={note}
            onChangeText={setNote}
            placeholder="Describe the problem (required)"
            placeholderTextColor="#525252"
            style={fieldStyle}
            className="mt-3 min-h-[80px] rounded-xl border px-3 py-3 text-sm text-ink"
            textAlignVertical="top"
          />
        ) : null}
      </Sheet>

      {/* Resend sheet */}
      <Sheet
        visible={resendOpen}
        onClose={() => setResendOpen(false)}
        title="Resend to another supplier"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onPress={() => setResendOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button className="flex-1" onPress={submitResend} disabled={busy}>
              Resend
            </Button>
          </>
        }
      >
        {suppliers.length === 0 ? (
          <Text className="text-sm text-gray600">No other linked suppliers available.</Text>
        ) : (
          suppliers.map((s) => (
            <Button
              key={String(s.id)}
              variant={resendSupplier === String(s.id) ? 'primary' : 'secondary'}
              className="mb-2"
              onPress={() => setResendSupplier(String(s.id))}
            >
              {s.name}
            </Button>
          ))
        )}
      </Sheet>
    </ScreenScroll>
  );
}

function Row({ label, value }) {
  return (
    <View className="flex-row justify-between py-1">
      <Text className="text-sm text-gray600">{label}</Text>
      <Text className="ml-3 flex-1 text-right text-sm text-ink">{value}</Text>
    </View>
  );
}
