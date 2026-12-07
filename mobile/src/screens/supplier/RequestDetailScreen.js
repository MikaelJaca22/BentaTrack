import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TextInput } from 'react-native';
import { Check, X, Truck, Clock, AlertTriangle } from 'lucide-react-native';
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

export default function RequestDetailScreen({ route, navigation }) {
  const toast = useToast();
  const id = route.params.id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [declineOpen, setDeclineOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [delivered, setDelivered] = useState({});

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

  async function accept() {
    setBusy(true);
    try {
      await client.post(`/restock/${id}/accept`);
      toast.success('Request accepted');
      load();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function decline() {
    if (!reason.trim()) {
      toast.error('A reason is required');
      return;
    }
    setBusy(true);
    try {
      await client.post(`/restock/${id}/decline`, { reason });
      toast.success('Request declined');
      setDeclineOpen(false);
      load();
    } catch (e) {
      toast.error(extractError(e).message);
    } finally {
      setBusy(false);
    }
  }

  function openDeliver() {
    const init = {};
    data.items.forEach((it) => {
      init[it.id] = it.quantityDelivered ?? it.quantityRequested;
    });
    setDelivered(init);
    setDeliverOpen(true);
  }

  async function submitDeliver() {
    setBusy(true);
    try {
      await client.post(`/restock/${id}/deliver`, {
        items: data.items.map((it) => ({
          itemId: it.id,
          quantityDelivered: Number(delivered[it.id] || 0),
        })),
      });
      toast.success('Marked as delivered');
      setDeliverOpen(false);
      load();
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

  const canAct = data.status === 'pending';
  const canDeliver = data.status === 'accepted' || data.status === 'discrepancy';

  return (
    <ScreenScroll>
      <View className="mb-3 flex-row items-center gap-2">
        <OnBgText className="text-base font-semibold">Request #{data.id}</OnBgText>
        <Badge status={data.status} />
      </View>

      <GlassSurface className="mb-3 w-full">
        <View className="p-4">
          <Row label="Store Owner" value={data.storeOwner.name} />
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

      {data.status === 'discrepancy' ? (
        <GlassSurface className="mb-3 w-full" borderColor="#000000" innerClassName="border-2">
          <View className="p-4">
            <View className="flex-row items-center gap-2">
              <AlertTriangle size={16} color="#0A0A0A" />
              <Text className="text-sm font-semibold text-ink">Report discrepancy</Text>
            </View>
            <Text className="mt-1 text-xs text-gray600">
              The store reported a discrepancy. Review the received quantities below and re-deliver.
            </Text>
            {data.items.map((it) => (
              <Text key={String(it.id)} className="mt-1 text-xs text-gray600">
                {it.name}: delivered {it.quantityDelivered ?? '—'}, received {it.quantityReceived ?? '—'}
              </Text>
            ))}
          </View>
        </GlassSurface>
      ) : null}

      {canAct ? (
        <GlassSurface className="mb-3 w-full" borderColor="#000000" innerClassName="border-2">
          <View className="p-4">
            <Text className="mb-3 text-sm font-semibold text-ink">Can fulfil this request?</Text>
            <View className="flex-row gap-2">
              <Button icon={Check} onPress={accept} disabled={busy} className="flex-1">
                Accept
              </Button>
              <Button variant="secondary" icon={X} onPress={() => setDeclineOpen(true)} disabled={busy} className="flex-1">
                Decline
              </Button>
            </View>
          </View>
        </GlassSurface>
      ) : null}

      {canDeliver ? (
        <View className="mb-3">
          <Button icon={Truck} onPress={openDeliver} disabled={busy}>
            Prepare and deliver goods
          </Button>
        </View>
      ) : null}

      <GlassSurface className="w-full">
        <View className="p-4">
          <Text className="mb-3 text-xs font-medium text-gray600">History</Text>
          {data.events.map((e) => (
            <View key={String(e.id)} className="mb-3 flex-row gap-2">
              <Clock size={14} color="#737373" />
              <View className="min-w-0 flex-1">
                <Text className="text-sm text-ink">{e.actorName} · {e.eventType}</Text>
                {e.message ? <Text className="text-xs text-gray500">{e.message}</Text> : null}
                <Text className="text-[11px] text-gray400">{formatDateTime(e.createdAt)}</Text>
              </View>
            </View>
          ))}
        </View>
      </GlassSurface>

      {/* Decline sheet */}
      <Sheet
        visible={declineOpen}
        onClose={() => setDeclineOpen(false)}
        title="Decline request"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onPress={() => setDeclineOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="secondary" icon={X} className="flex-1" onPress={decline} disabled={busy}>
              {busy ? 'Declining…' : 'Decline'}
            </Button>
          </>
        }
      >
        <TextInput
          multiline
          value={reason}
          onChangeText={setReason}
          placeholder="Reason (required) — why you cannot fulfil this request"
          placeholderTextColor="#525252"
          style={fieldStyle}
          className="min-h-[80px] rounded-xl border px-3 py-3 text-sm text-ink"
          textAlignVertical="top"
        />
      </Sheet>

      {/* Deliver sheet */}
      <Sheet
        visible={deliverOpen}
        onClose={() => setDeliverOpen(false)}
        title="Enter delivered quantities"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onPress={() => setDeliverOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button icon={Truck} className="flex-1" onPress={submitDeliver} disabled={busy}>
              {busy ? 'Saving…' : 'Mark Delivered'}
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
              <Text className="text-xs text-gray600">Requested: {it.quantityRequested}</Text>
            </View>
            <TextInput
              keyboardType="numeric"
              value={String(delivered[it.id] ?? 0)}
              onChangeText={(v) => setDelivered((prev) => ({ ...prev, [it.id]: Number(v) }))}
              accessibilityLabel={`Delivered quantity for ${it.name}`}
              style={fieldStyle}
              className="w-[72px] rounded-xl border px-2 py-2 text-center text-sm text-ink"
            />
          </View>
        ))}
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
