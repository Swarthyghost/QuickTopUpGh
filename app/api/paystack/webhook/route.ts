import { NextResponse } from "next/server";
import { isValidSignature, paystackEnabled } from "@/lib/paystack";
import { settlePayment } from "@/lib/settle";

// Leaves time for the post-dispatch status follow-up (lib/fulfil.ts followUpOrder).
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!paystackEnabled()) return new NextResponse(null, { status: 404 });

  const raw = await request.text();
  if (!(await isValidSignature(raw, request.headers.get("x-paystack-signature")))) {
    return new NextResponse(null, { status: 401 });
  }

  const event = JSON.parse(raw);
  if (event.event === "charge.success" && event.data?.reference) {
    await settlePayment(event.data.reference);
  }
  return NextResponse.json({ received: true });
}
