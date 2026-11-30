import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { welcomeEmail } from "./layout";
import { sendEmail } from "./send";

// Claims the profile's welcome slot first, so the email goes out at most once.
export async function sendWelcomeOnce(userId: string, email: string) {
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
