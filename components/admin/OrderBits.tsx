import { Clock } from "lucide-react";
import { STATUS_LABEL, STATUS_TONE, isStuck, type OrderStatus } from "@/lib/admin/format";
import { Badge } from "./ui/badge";

type O = { status: OrderStatus; created_at: string; paid: boolean; refund_status?: string | null };

// Delivery status pill; pending/processing for over 5 minutes shows as stuck.
export function DeliveryPill({ order }: { order: O }) {
  if (isStuck(order)) {
    return <Badge tone="amber"><Clock className="size-3" /> Stuck · {STATUS_LABEL[order.status]}</Badge>;
  }
  return <Badge tone={STATUS_TONE[order.status]}>{STATUS_LABEL[order.status]}</Badge>;
}

export function PaymentPill({ order }: { order: O }) {
  if (order.refund_status === "refunded") return <Badge tone="grey">Refunded</Badge>;
  if (order.refund_status === "pending") return <Badge tone="amber">Refund pending</Badge>;
  if (order.refund_status === "failed") return <Badge tone="red">Refund failed</Badge>;
  return order.paid ? <Badge tone="green">Paid</Badge> : <Badge tone="grey">Unpaid</Badge>;
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 px-4 py-14 text-center">
      <p className="font-semibold">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}
