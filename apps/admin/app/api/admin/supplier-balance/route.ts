import { NextResponse } from "next/server";
import { apiUrl } from "@/lib/api-url";

async function proxySupplierBalance(request: Request) {
  const cookie = request.headers.get("cookie");
  if (!cookie) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const upstream = await fetch(apiUrl("/api/admin/supplier-balance"), {
      method: request.method,
      headers: {
        cookie,
        origin: request.headers.get("origin") ?? new URL(request.url).origin,
      },
      cache: "no-store",
    });

    const headers = new Headers({
      "Cache-Control": "no-store",
      "Content-Type": upstream.headers.get("content-type") ?? "application/json",
    });
    for (const cookie of upstream.headers.getSetCookie()) {
      headers.append("Set-Cookie", cookie);
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers,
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
