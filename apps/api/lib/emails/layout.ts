// Shared QuickTopUpGh email design. Email clients need tables and inline styles.

export const SITE = "https://www.quicktopupgh.com";

export const SERVICE_LINKS = [
  { label: "Buy Data", href: `${SITE}/buy#data` },
  { label: "Buy Airtime", href: `${SITE}/buy#airtime` },
  { label: "Gift Cards", href: `${SITE}/gift-cards` },
  { label: "Utilities", href: `${SITE}/utilities` },
  { label: "Result Checkers", href: `${SITE}/results` },
  { label: "My Wallet", href: `${SITE}/wallet` },
];

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function emailLayout(opts: {
  preview: string;
  heading: string;
  paragraphs: string[];
  button: { label: string; href: string };
  footnote?: string;
}) {
  const links = SERVICE_LINKS.map(
    (l) =>
      `<td width="50%" style="padding:5px"><a href="${l.href}" style="display:block;padding:12px 8px;border:1px solid #e4e6eb;border-radius:12px;background:#f6f7f9;color:#111318;font-weight:700;font-size:14px;text-align:center;text-decoration:none">${l.label}</a></td>`,
  );
  const rows = [];
  for (let i = 0; i < links.length; i += 2) rows.push(`<tr>${links[i]}${links[i + 1] ?? "<td></td>"}</tr>`);

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.heading)}</title></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Helvetica,Arial,sans-serif;color:#111318">
<div style="display:none;max-height:0;overflow:hidden">${esc(opts.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e4e6eb">
  <tr><td style="background:#111318;padding:22px 28px;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px">
    Quick<span style="color:#ffcc00">TopUp</span>Gh
  </td></tr>
  <tr><td style="padding:30px 28px 8px">
    <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:#111318">${esc(opts.heading)}</h1>
    ${opts.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#4a4f5c">${p}</p>`).join("\n    ")}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:10px 0 24px"><tr><td style="border-radius:999px;background:#ffcc00">
      <a href="${opts.button.href}" style="display:inline-block;padding:14px 30px;font-size:16px;font-weight:700;color:#111318;text-decoration:none">${esc(opts.button.label)}</a>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:0 23px 24px">
    <p style="margin:0 5px 8px;font-size:14px;font-weight:700;color:#111318">What you can do on QuickTopUpGh</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join("")}</table>
  </td></tr>
  <tr><td style="padding:18px 28px;background:#f6f7f9;font-size:12px;line-height:1.6;color:#7c8190">
    ${opts.footnote ? `${opts.footnote}<br>` : ""}Non-expiry data &middot; Instant delivery &middot; Secure payment &middot; No hidden fees<br>
    &copy; QuickTopUpGh &middot; <a href="${SITE}" style="color:#7c8190">quicktopupgh.com</a>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function welcomeEmail(username: string) {
  return {
    subject: "Welcome to QuickTopUpGh 🎉",
    html: emailLayout({
      preview: "Your account is ready. Buy data, airtime and more at the best prices.",
      heading: `Welcome, ${username}!`,
      paragraphs: [
        "Your QuickTopUpGh account is confirmed and ready to use.",
        "Buy MTN, Telecel and AirtelTigo data and airtime at the best prices, track every order, and pay from your wallet in seconds.",
      ],
      button: { label: "Start topping up", href: `${SITE}/buy` },
      footnote: "You're receiving this because you created a QuickTopUpGh account.",
    }),
  };
}
