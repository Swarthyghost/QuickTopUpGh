import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, after } from "next/server";
import { emailEnabled } from "@/lib/emails/send";
import { sendWelcomeOnce } from "@/lib/emails/welcome";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["email", "signup", "magiclink", "recovery", "invite", "email_change"];

// Confirmation links from our email templates land here. The token is checked on the
// server, so the link works on any device — not just the browser that signed up.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      const user = data.user;
      if (user?.email && emailEnabled()) after(() => sendWelcomeOnce(user.id, user.email!));
      return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next"), "/welcome"), url.origin));
    }
  }
  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
