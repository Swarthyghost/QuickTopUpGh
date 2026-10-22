"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

// Sends a reset link. Always shows the same message, so it can't be used to check which emails have accounts.
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setError("Enter the email address you signed up with.");
    setBusy(true);
    const { error } = await createClient().auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    // Rate limits are the only error worth showing; everything else gets the neutral message.
    if (error?.status === 429) return setError("Too many requests. Please wait a minute and try again.");
    setSent(true);
  }

  return (
    <main className="page container page--narrow">
      <div className="card auth-card">
        <h1>Forgot your password?</h1>
        {sent ? (
          <>
            <p className="form-msg is-info" role="status">
              If an account exists for <strong>{email.trim()}</strong>, we&apos;ve sent a link to reset your password. Check your inbox (and spam).
            </p>
            <p className="muted">The link works on any device and expires after a short time.</p>
            <Link href="/login" className="btn btn--primary btn--block">Back to log in</Link>
          </>
        ) : (
          <>
            <p className="muted">Enter your email and we&apos;ll send you a link to set a new password.</p>
            <form onSubmit={onSubmit} noValidate>
              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email" type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus
                />
              </div>
              {error && <p className="form-msg is-error" role="alert">{error}</p>}
              <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
                {busy ? "Sending…" : "Send reset link"}
              </button>
            </form>
            <p className="auth-card__switch">Remembered it? <Link href="/login">Log in</Link></p>
          </>
        )}
      </div>
    </main>
  );
}
