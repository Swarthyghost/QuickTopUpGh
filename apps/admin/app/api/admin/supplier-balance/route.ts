import { NextResponse } from "next/server";
import { requireStaffApi } from "@/lib/admin/auth";
import { apiUrl } from "@/lib/api-url";

async function proxySupplierBalance(request: Request) {
  const staff = await requireStaffApi();
  if (staff instanceof NextResponse) return staff;

  const cookie = request.headers.get("cookie");
  if (!cookie) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const upstream = await fetch(apiUrl("/api/admin/supplier-balance"), {
      method: request.method,
      headers: { cookie },
      cache: "no-store",
    });

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      },
    });
  } catch (error) {
    console.error("Could not reach the supplier API", error);
    return NextResponse.json({ error: "Could not reach the supplier API." }, { status: 502 });
  }
}

export async function GET(request: Request) {
  return proxySupplierBalance(request);
}

export async function POST(request: Request) {
  return proxySupplierBalance(request);
}
