"use client";

import { BadgeCheck, Landmark, RefreshCw, RotateCcw, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/admin/orders/actions";
import { checkSupplierStatus, markDelivered, refundToPaystack, refundToWallet, retryDelivery } from "@/app/admin/orders/actions";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "./ui/dialog";
import { Label, Textarea } from "./ui/field";

type Kind = "check" | "retry" | "wallet" | "paystack" | "delivered";

const ACTIONS: Record<Kind, {
  label: string; icon: ReactNode; title: string; body: string; confirm: string; danger?: boolean;
  run: (id: string, reason: string) => Promise<ActionResult>;
}> = {
  check: {
    label: "Check status", icon: <RefreshCw />, title: "Check status with the supplier?",
    body: "Asks the supplier where this order is and updates it. Nothing is sent or charged.",
    confirm: "Check status", run: checkSupplierStatus,
  },
  retry: {
    label: "Retry delivery", icon: <RotateCcw />, title: "Retry delivery?",
    body: "Sends this order to the supplier again. Already-delivered orders are never re-sent.",
    confirm: "Retry delivery", run: retryDelivery,
  },
  wallet: {
    label: "Refund to wallet", icon: <Undo2 />, title: "Refund to wallet?",
    body: "Credits the full order amount to the customer's wallet and marks the order refunded. This can only happen once.",
    confirm: "Refund to wallet", danger: true, run: refundToWallet,
  },
  paystack: {
    label: "Refund to Paystack", icon: <Landmark />, title: "Refund to Paystack?",
    body: "Sends the money back to the customer's mobile money or card through Paystack. This can only happen once.",
    confirm: "Send Paystack refund", danger: true, run: refundToPaystack,
  },
  delivered: {
    label: "Mark as delivered", icon: <BadgeCheck />, title: "Mark as delivered manually?",
    body: "Use this when you've delivered the bundle or airtime yourself. The order will count as successful.",
    confirm: "Mark delivered", run: markDelivered,
  },
};

// Confirms an action in a dialog with a required reason, then shows the result as a toast.
export function OrderAction({ kind, orderId, compact }: { kind: Kind; orderId: string; compact?: boolean }) {
  const a = ACTIONS[kind];
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      const res = await a.run(orderId, reason);
      if (res.ok) {
        toast.success(res.message);
        setOpen(false);
        setReason("");
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={a.danger ? "outline" : "outline"} size={compact ? "sm" : "md"}>{a.icon}{a.label}</Button>
      </DialogTrigger>
      <DialogContent title={a.title} description={a.body}>
        <Label htmlFor={`reason-${kind}`}>Reason (saved to the audit log)</Label>
        <Textarea
          id={`reason-${kind}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Customer reported no data received"
          autoFocus
        />
        <div className="mt-4 flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
          <Button variant={a.danger ? "danger" : "primary"} onClick={submit} disabled={pending || reason.trim().length < 3}>
            {pending ? "Working…" : a.confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
