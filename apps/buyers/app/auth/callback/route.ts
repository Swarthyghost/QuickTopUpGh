import { NextResponse, after } from "next/server";
import { emailEnabled } from "@/lib/emails/send";
import { sendWelcomeOnce } from "@/lib/emails/welcome";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

// Finishes Google sign-in (and older-style email links), then returns the user to the site.
// This flow only works in the browser that started it; email links use /auth/confirm instead.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const user = data.user;
      // Send after the redirect so the user isn't kept waiting.
      if (user?.email && emailEnabled()) after(() => sendWelcomeOnce(user.id, user.email!));
      return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), url.origin));
    }
  }
  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
