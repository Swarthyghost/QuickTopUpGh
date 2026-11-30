import type { NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/proxy";

// Refreshes the buyer session cookie on page requests.
export async function proxy(request: NextRequest) {
  const { response } = await refreshSupabaseSession(request);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|assets/|favicon.ico).*)"],
};
