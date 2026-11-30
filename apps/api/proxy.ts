import { NextResponse, type NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/proxy";

const developmentOrigins = ["http://localhost:3000", "http://localhost:3001"];

function allowedOrigins() {
  const configured = process.env.API_ALLOWED_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean);
  return configured?.length ? configured : process.env.NODE_ENV === "production" ? [] : developmentOrigins;
}

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export async function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname === "/api/paystack/webhook"
    || request.nextUrl.pathname === "/api/kingflexy/webhook"
  ) {
    return NextResponse.next({ request });
  }

  const origin = request.headers.get("origin");
  const allowed = origin !== null && allowedOrigins().includes(origin);

  if (request.method === "OPTIONS") {
    if (!allowed || !origin) return new NextResponse(null, { status: 403 });
    return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (!["GET", "HEAD"].includes(request.method) && !allowed) {
    return NextResponse.json({ error: "Origin not allowed." }, { status: 403 });
  }

  const { response } = await refreshSupabaseSession(request);
  if (allowed && origin) {
    Object.entries(corsHeaders(origin)).forEach(([name, value]) => response.headers.set(name, value));
  }
  return response;
}

export const config = {
  matcher: ["/api/:path*"],
};
