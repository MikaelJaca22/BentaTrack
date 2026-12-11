import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TextInput } from 'react-native';
import { Check, X, Truck, AlertTriangle } from 'lucide-react-native';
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

  const detailRows = [
    ['Store Owner', data.storeOwner.name],
    ['Supplier', data.supplier.name],
    ['Created', formatDateTime(data.createdAt)],
    ...(data.acceptedAt ? [['Accepted', formatDateTime(data.acceptedAt)]] : []),
    ...(data.note ? [['Note', data.note]] : []),
    ...(data.declineReason ? [['Declined reason', data.declineReason]] : []),
  ];

  return (
    <ScreenScroll>
      <View className="mb-3 flex-row items-center gap-2">
        <OnBgText className="text-base font-semibold">Request #{data.id}</OnBgText>
        <Badge status={data.status} />
      </View>

      <GlassSurface className="mb-3 w-full">
        <View className="flex-row items-center border-b border-white/50 px-4 py-2">
          <Text style={{ width: 110 }} className="text-xs font-semibold text-gray600">
            Field
          </Text>
          <Text className="flex-1 text-xs font-semibold text-gray600">Details</Text>
        </View>
        {detailRows.map(([label, value], i) => (
          <View
            key={label}
            className={`flex-row items-start px-4 py-2 ${i > 0 ? 'border-t border-white/40' : ''}`}
          >
            <Text style={{ width: 110 }} className="text-sm font-medium text-ink">
              {label}
            </Text>
            <Text className="min-w-0 flex-1 text-sm text-ink">{value}</Text>
          </View>
        ))}
      </GlassSurface>

      <GlassSurface variant="transparent" className="mb-3 w-full">
        <View className="flex-row items-center border-b border-white/50 px-4 py-2">
          <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Items</Text>
          <Text style={{ width: 38 }} className="text-right text-xs font-semibold text-gray600">
            Req
          </Text>
          <Text style={{ width: 38 }} className="text-right text-xs font-semibold text-gray600">
            Del
          </Text>
          <Text style={{ width: 38 }} className="text-right text-xs font-semibold text-gray600">
            Rec
          </Text>
        </View>
        {data.items.map((it, i) => (
          <View
            key={String(it.id)}
            className={`flex-row items-center px-4 py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-2 pr-2">
              <ProductImage src={it.imageUrl} alt={it.name} size={36} iconSize={14} />
              <Text className="min-w-0 flex-1 text-sm font-medium text-ink" numberOfLines={2}>
                {it.name}
              </Text>
            </View>
            <Text style={{ width: 38 }} className="text-right text-sm text-ink">
              {it.quantityRequested}
            </Text>
            <Text style={{ width: 38 }} className="text-right text-sm text-ink">
              {it.quantityDelivered ?? '—'}
            </Text>
            <Text style={{ width: 38 }} className="text-right text-sm text-ink">
              {it.quantityReceived ?? '—'}
            </Text>
          </View>
        ))}
      </GlassSurface>

      {data.status === 'discrepancy' ? (
        <GlassSurface className="mb-3 w-full" borderColor="#000000" innerClassName="border-2">
          <View className="p-4">
            <View className="flex-row items-center gap-2">
              <AlertTriangle size={16} color="#D97706"  />
              <Text className="text-sm font-semibold text-ink">Report discrepancy</Text>
            </View>
            <Text className="mt-1 text-xs text-gray600">
              The store reported a discrepancy. Review the received quantities below and re-deliver.
            </Text>
            <View className="mt-2 flex-row items-center border-b border-white/50 pb-2">
              <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Product</Text>
              <Text style={{ width: 76 }} className="text-right text-xs font-semibold text-gray600">
                Delivered
              </Text>
              <Text style={{ width: 76 }} className="text-right text-xs font-semibold text-gray600">
                Received
              </Text>
            </View>
            {data.items.map((it, i) => (
              <View
                key={String(it.id)}
                className={`flex-row items-center py-2 ${i > 0 ? 'border-t border-white/40' : ''}`}
              >
                <Text className="min-w-0 flex-1 pr-2 text-xs text-ink" numberOfLines={1}>
                  {it.name}
                </Text>
                <Text style={{ width: 76 }} className="text-right text-xs text-ink">
                  {it.quantityDelivered ?? '—'}
                </Text>
                <Text style={{ width: 76 }} className="text-right text-xs text-ink">
                  {it.quantityReceived ?? '—'}
                </Text>
              </View>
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
        <Text className="px-4 pt-3 text-xs font-medium text-gray600">History</Text>
        <View className="flex-row items-center border-b border-white/50 px-4 pb-2 pt-1">
          <Text style={{ width: 92 }} className="text-xs font-semibold text-gray600">
            Date
          </Text>
          <Text className="min-w-0 flex-1 px-1 text-xs font-semibold text-gray600">Actor / Event</Text>
          <Text className="min-w-0 flex-1 text-xs font-semibold text-gray600">Message</Text>
        </View>
        {data.events.map((e, i) => (
          <View
            key={String(e.id)}
            className={`flex-row items-start px-4 py-2.5 ${i > 0 ? 'border-t border-white/40' : ''}`}
          >
            <Text style={{ width: 92 }} className="text-[11px] leading-tight text-gray600" numberOfLines={2}>
              {formatDateTime(e.createdAt)}
            </Text>
            <View className="min-w-0 flex-1 px-1">
              <Text className="text-xs text-ink" numberOfLines={2}>
                {e.actorName}
              </Text>
              <Text className="text-[11px] font-medium text-gray600" numberOfLines={2}>
                {e.eventType}
              </Text>
            </View>
            <Text className="min-w-0 flex-1 text-xs text-gray600">{e.message || '—'}</Text>
          </View>
        ))}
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

