// Writes the Supabase auth email templates from the shared email design.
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
