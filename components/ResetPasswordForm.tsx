"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { PasswordField } from "./PasswordField";

// Shown after the reset link signs the user in; sets their new password.
export function ResetPasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Your new password must be at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      return setError(
        error.message.toLowerCase().includes("different")
          ? "Choose a password you haven't used before."
          : "Couldn't update your password. Request a new reset link and try again.",
      );
    }
    setDone(true);
    router.refresh();
  }

  return (
    <main className="page container page--narrow">
      <div className="card auth-card">
        <h1>{done ? "Password updated" : "Set a new password"}</h1>
        {done ? (
          <>
            <p className="form-msg is-info" role="status">Your password has been changed and you&apos;re logged in.</p>
            <Link href="/" className="btn btn--primary btn--block">Continue to QuickTopUpGh</Link>
          </>
        ) : (
          <>
            <p className="muted">For {email}</p>
            <form onSubmit={onSubmit} noValidate>
              <PasswordField id="new-password" label="New password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters." />
              <PasswordField id="confirm-password" label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
              {error && <p className="form-msg is-error" role="alert">{error}</p>}
              <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
                {busy ? "Saving…" : "Save new password"}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
