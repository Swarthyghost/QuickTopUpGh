// Signed "PIN entered" cookie for the admin. Works in the proxy and on the server (Web Crypto).
// Token: <userId>.<expiresMs>.<HMAC-SHA256>, bound to one user and valid for 12 hours.

export const PIN_COOKIE = "admin_pin";
export const PIN_TTL_SECONDS = 12 * 60 * 60;

const enc = new TextEncoder();

async function hmacKey() {
  // Derived from the server-only Supabase secret, so no extra env var is needed.
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(`qtu-admin-pin-v1:${secret}`));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const fromB64url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

export async function signPinToken(userId: string) {
  const payload = `${userId}.${Date.now() + PIN_TTL_SECONDS * 1000}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

export async function isValidPinToken(token: string | undefined, userId: string) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [id, exp, sig] = parts;
  if (id !== userId || !(Number(exp) > Date.now())) return false;
  try {
    return await crypto.subtle.verify("HMAC", await hmacKey(), fromB64url(sig), enc.encode(`${id}.${exp}`));
  } catch {
    return false;
  }
}
