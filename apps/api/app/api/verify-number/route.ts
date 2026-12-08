import { NextResponse } from "next/server";
import { verifyMtnNumber } from "@/lib/suppliers/kingflexy";

// Public pre-purchase check: can this MTN number receive data bundles?
// POST { phone: "024XXXXXXX" } → { status: "allowed" | "not_allowed" | "unknown", message }
const MTN_PREFIXES = ["024", "025", "053", "054", "055", "059"];

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const phone = String(body?.phone ?? "").replace(/\D/g, "");
  if (!/^0\d{9}$/.test(phone)) return NextResponse.json({ error: "Enter a 10-digit phone number." }, { status: 400 });
  if (!MTN_PREFIXES.includes(phone.slice(0, 3))) {
    return NextResponse.json({ error: "Number checks are for MTN numbers only." }, { status: 400 });
  }
  return NextResponse.json(await verifyMtnNumber(phone));
}
