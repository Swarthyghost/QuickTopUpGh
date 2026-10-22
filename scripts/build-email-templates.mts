// Writes the Supabase auth email templates (confirm sign-up, reset password) from the shared email design.
// Run: node scripts/build-email-templates.mts — then paste the files into
// Supabase → Authentication → Emails.
import { writeFileSync } from "node:fs";
import { emailLayout } from "../lib/emails/layout.ts";

const confirm = emailLayout({
  preview: "Confirm your email to finish creating your QuickTopUpGh account.",
  heading: "Confirm your email",
  paragraphs: [
    "Thanks for signing up with QuickTopUpGh! Tap the button below to confirm your email and activate your account.",
  ],
  // Supabase fills in the token; /auth/confirm checks it on the server, so the
  // link works on any device and finishes on the welcome page.
  button: {
    label: "Confirm my account",
    href: "{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/welcome",
  },
  footnote: "Didn't sign up? You can safely ignore this email.",
});

writeFileSync(new URL("../supabase/email-templates/confirm-signup.html", import.meta.url), confirm);
console.log("wrote supabase/email-templates/confirm-signup.html");

const reset = emailLayout({
  preview: "Reset your QuickTopUpGh password.",
  heading: "Reset your password",
  paragraphs: [
    "We received a request to reset the password for your QuickTopUpGh account. Tap the button below to choose a new one.",
    "This link expires soon and can only be used once.",
  ],
  button: {
    label: "Set a new password",
    href: "{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password",
  },
  footnote: "Didn't ask to reset your password? You can safely ignore this email; your password won't change.",
});

writeFileSync(new URL("../supabase/email-templates/reset-password.html", import.meta.url), reset);
console.log("wrote supabase/email-templates/reset-password.html");
