import { NextResponse, after } from "next/server";
import { welcomeEmail } from "@/lib/emails/layout";
import { emailEnabled, sendEmail } from "@/lib/emails/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Finishes email confirmation and Google sign-in, then returns the user to the site.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const user = data.user;
      if (user?.email && emailEnabled()) {
        // Send after the redirect so the user isn't kept waiting.
        after(() => sendWelcomeOnce(user.id, user.email!));
      }
      return NextResponse.redirect(new URL(safeNext, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/login?error=auth", url.origin));
}

// Claims the profile's welcome slot first, so the email goes out at most once.
async function sendWelcomeOnce(userId: string, email: string) {
  const admin = createAdminClient();
  const { data: claimed } = await admin
    .from("profiles")
    .update({ welcome_sent_at: new Date().toISOString() })
    .eq("id", userId)
    .is("welcome_sent_at", null)
    .select("username")
    .maybeSingle();
  if (!claimed) return;

  const sent = await sendEmail(email, welcomeEmail(claimed.username));
  if (!sent) {
    // Release the slot so the next sign-in can retry.
    await admin.from("profiles").update({ welcome_sent_at: null }).eq("id", userId);
  }
}
