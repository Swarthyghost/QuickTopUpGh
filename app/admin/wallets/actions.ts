"use server";

import { revalidatePath } from "next/cache";
import { Forbidden, audit, requireStaff } from "@/lib/admin/auth";
import { newReference } from "@/lib/paystack";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdjustResult = { ok: boolean; message: string };

// Owner-only manual credit/debit. Goes through the ledger like every other balance change.
export async function adjustWallet(userId: string, type: "credit" | "debit", amountInput: string, reason: string): Promise<AdjustResult> {
  try {
    const staff = await requireStaff("owner");
    const why = reason.trim();
    const amount = Math.round(Number(amountInput) * 100) / 100;
    if (type !== "credit" && type !== "debit") return { ok: false, message: "Choose credit or debit." };
    if (!(amount > 0 && amount <= 100_000)) return { ok: false, message: "Enter an amount between GH₵ 0.01 and GH₵ 100,000." };
    if (why.length < 3) return { ok: false, message: "Please give a reason (at least 3 characters)." };

    const admin = createAdminClient();
    const { data: before } = await admin.from("profiles").select("balance").eq("id", userId).single();
    if (!before) return { ok: false, message: "User not found." };

    const { data: after, error } = await admin.rpc("admin_adjust_wallet", {
      p_user: userId, p_type: type, p_amount: amount, p_admin: staff.id, p_reason: why, p_reference: newReference("ADJ"),
    });
    if (error?.message.includes("INSUFFICIENT_BALANCE")) return { ok: false, message: "That debit is more than the wallet balance." };
    if (error) throw error;

    await audit({
      admin: staff, action: `wallet.${type}`, entity: "wallet", entityId: userId, reason: why,
      before: { balance: Number(before.balance) }, after: { balance: Number(after), amount },
    });
    revalidatePath(`/admin/wallets/${userId}`);
    revalidatePath("/admin/wallets");
    return { ok: true, message: `${type === "credit" ? "Credited" : "Debited"} GH₵ ${amount.toFixed(2)}. New balance GH₵ ${Number(after).toFixed(2)}.` };
  } catch (e) {
    if (e instanceof Forbidden) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "Something went wrong. Nothing was changed." };
  }
}
