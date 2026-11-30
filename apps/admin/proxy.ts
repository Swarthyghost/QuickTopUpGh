import { NextResponse, type NextRequest } from "next/server";
import { PIN_COOKIE, isValidPinToken } from "@/lib/admin/pin";
import { refreshSupabaseSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { response, supabase, user } = await refreshSupabaseSession(request);
  const path = request.nextUrl.pathname;

  if (path === "/admin" || path.startsWith("/admin/")) {
    if (!user) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", request.nextUrl.pathname);
      return NextResponse.redirect(login);
    }

    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (profile?.role !== "support" && profile?.role !== "owner") {
      return NextResponse.redirect(new URL("/login?error=unauthorized", request.url));
    }

    if (!(await isValidPinToken(request.cookies.get(PIN_COOKIE)?.value, user.id))) {
      const pin = new URL("/admin-pin", request.url);
      pin.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
      return NextResponse.redirect(pin);
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
