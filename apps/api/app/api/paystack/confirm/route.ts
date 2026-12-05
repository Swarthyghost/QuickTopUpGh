import { NextResponse } from "next/server";
import { paystackEnabled } from "@/lib/paystack";
import { settlePayment } from "@/lib/settle";

export const maxDuration = 60;

const REFERENCE_PATTERN = /^(?:QTU|TOP)-[A-Z0-9]+-[A-F0-9]{8}$/;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const reference = typeof body?.reference === "string" ? body.reference.trim().toUpperCase() : "";
  if (!REFERENCE_PATTERN.test(reference)) {
    return NextResponse.json({ error: "Invalid payment reference." }, { status: 400 });
  }
  if (!paystackEnabled()) {
    return NextResponse.json({ error: "Payments are not enabled." }, { status: 503 });
  }

  try {
    const result = await settlePayment(reference);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not confirm Paystack payment", { reference, error });
    return NextResponse.json({ error: "Could not confirm payment." }, { status: 502 });
  }
}
