"use client";

import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { adjustWallet } from "@/app/admin/wallets/actions";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "./ui/dialog";
import { Input, Label, Textarea } from "./ui/field";

// Owner-only: confirm a manual credit or debit with an amount and a reason.
export function WalletAdjust({ userId, username, type }: { userId: string; username: string; type: "credit" | "debit" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const isCredit = type === "credit";

  function submit() {
    start(async () => {
      const res = await adjustWallet(userId, type, amount, reason);
      if (res.ok) {
        toast.success(res.message);
        setOpen(false);
        setAmount("");
        setReason("");
        router.refresh();
      } else toast.error(res.message);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{isCredit ? <Plus /> : <Minus />}{isCredit ? "Credit" : "Debit"}</Button>
      </DialogTrigger>
      <DialogContent
        title={`${isCredit ? "Credit" : "Debit"} ${username}'s wallet`}
        description="This adds a manual adjustment to the ledger and the audit log. It can't be edited afterwards."
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="adj-amount">Amount (GH₵)</Label>
            <Input id="adj-amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </div>
          <div>
            <Label htmlFor="adj-reason">Reason</Label>
            <Textarea id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Goodwill credit for delayed order" />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
          <Button variant={isCredit ? "primary" : "danger"} onClick={submit} disabled={pending || !(Number(amount) > 0) || reason.trim().length < 3}>
            {pending ? "Working…" : `${isCredit ? "Credit" : "Debit"} GH₵ ${Number(amount || 0).toFixed(2)}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
