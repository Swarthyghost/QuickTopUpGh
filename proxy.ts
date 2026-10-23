import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { PIN_COOKIE, isValidPinToken } from "./lib/admin/pin";

// Refreshes the Supabase session cookie on every page request and guards /admin.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  // /admin: first line of defence (login, staff role, PIN). Every admin page, action and API also re-checks the role server-side.
  const path = request.nextUrl.pathname;
  if (path === "/admin" || path.startsWith("/admin/")) {
    if (!user) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", request.nextUrl.pathname);
      return NextResponse.redirect(login);
    }
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (profile?.role !== "support" && profile?.role !== "owner") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    // Second step: the 4-digit admin PIN (signed cookie, 12 hours, bound to this user).
    if (!(await isValidPinToken(request.cookies.get(PIN_COOKIE)?.value, user.id))) {
      const pin = new URL("/admin-pin", request.url);
      pin.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
      return NextResponse.redirect(pin);
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|assets/|favicon.ico|api/paystack/webhook|api/kingflexy/webhook).*)"],
};
