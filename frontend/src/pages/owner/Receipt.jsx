import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MonitorDown } from 'lucide-react';
import client, { extractError } from '../../api/client.js';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import ReceiptCard from '../../components/ReceiptCard.jsx';

export default function Receipt() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client
      .get(`/sales/${id}`)
      .then((res) => setData(res.data))
      .catch((e) => toast.error(extractError(e).message))
      .finally(() => setLoading(false));
  }, [id, toast]);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center gap-2">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray100 touch-target"
          aria-label="Back"
        >
          <ArrowLeft size={18} strokeWidth={1.5}  color="#475569" />
        </button>
        <span
          className="text-sm font-medium text-on-bg"
          style={{ textShadow: '2px 2px 4px rgba(107, 114, 128, 0.55)' }}
        >
          Receipt
        </span>
      </div>

      <div className="no-print flex flex-wrap gap-2">
        <Button variant="secondary" icon={MonitorDown} onClick={() => window.print()}>
          Print
        </Button>
      </div>

      <ReceiptCard data={data} className="print-area print-center" />
    </div>
  );
}
