import "server-only";

const FROM = "QuickTopUpGh <no-reply@quicktopupgh.com>";

export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY);

// Sends one email through Resend. Returns false (never throws) if it couldn't.
export async function sendEmail(to: string, email: { subject: string; html: string }) {
  if (!emailEnabled()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject: email.subject, html: email.html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
