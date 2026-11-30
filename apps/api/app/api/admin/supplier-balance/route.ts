import { NextResponse } from "next/server";
import { audit, requireStaffApi } from "@/lib/admin/auth";
import { getSupplierBalance } from "@/lib/admin/supplier";

// GET: cached supplier balance (staff only).
export async function GET() {
  const staff = await requireStaffApi();
  if (staff instanceof NextResponse) return staff;
  return NextResponse.json(await getSupplierBalance());
}

// POST: force a fresh check (staff only).
export async function POST() {
  const staff = await requireStaffApi();
  if (staff instanceof NextResponse) return staff;
  const balance = await getSupplierBalance(true);
  await audit({ admin: staff, action: "supplier.balance_refresh", entity: "supplier", entityId: balance.supplier, after: { ok: balance.ok, balance: balance.balance } });
  return NextResponse.json(balance);
}
