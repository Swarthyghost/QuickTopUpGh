"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { PasswordField } from "./PasswordField";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const GOOGLE_ON = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "on";

export function AuthForm({
  mode,
  defaultNext = "/",
  initialNext,
  initialError,
  allowAccountCreation = true,
  allowPasswordReset = true,
  passwordResetHref = "/forgot-password",
}: {
  mode: "login" | "signup";
  defaultNext?: string;
  initialNext?: string;
  initialError?: string;
  allowAccountCreation?: boolean;
  allowPasswordReset?: boolean;
  passwordResetHref?: string;
}) {
  const router = useRouter();
  const next = initialNext?.startsWith("/") && !initialNext.startsWith("//") ? initialNext : defaultNext;
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    initialError === "unauthorized" ? "This account does not have staff access." : "",
  );
  const [info, setInfo] = useState(
    initialError === "link"
      ? "That link has already been used or has expired. If you were confirming your email, it's probably done — just log in below. For a password reset, request a new link."
      : "",
  );
  const [busy, setBusy] = useState(false);

  const callbackUrl = (to = next) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    const supabase = createClient();

    if (mode === "signup") {
      const name = username.trim().toLowerCase();
      if (!USERNAME_RE.test(name)) return setError("Username must be 3–20 letters, numbers or underscores.");
      if (password.length < 8) return setError("Password must be at least 8 characters.");
      setBusy(true);
      const { data: available } = await supabase.rpc("username_available", { p_username: name });
      if (available === false) {
        setBusy(false);
        return setError("That username is taken. Try another.");
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { username: name }, emailRedirectTo: callbackUrl("/welcome") },
      });
      setBusy(false);
      if (error) return setError(error.message);
      if (!data.session) {
        return setInfo("Check your email and tap the confirmation link to finish creating your account.");
      }
    } else {
      setBusy(true);
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) return setError(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
    }

    // The admin has its own layout and styles, so enter it with a full page load.
    if (next.startsWith("/admin")) {
      window.location.assign(next);
      return;
    }
    router.push(next);
    router.refresh();
  }

  async function google() {
    setError("");
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) setError(error.message);
  }

  const isSignup = mode === "signup";

  return (
    <main className="page container page--narrow">
      <div className="card auth-card">
        <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
        <p className="muted">
          {isSignup ? "Track your orders and pay from your wallet." : "Log in to your QuickTopUpGh account."}
        </p>

        {GOOGLE_ON && (
          <>
            <button type="button" className="btn btn--outline btn--block" onClick={google}>
              Continue with Google
            </button>
            <div className="divider"><span>or</span></div>
          </>
        )}

        <form onSubmit={onSubmit} noValidate>
          {isSignup && (
            <div className="field">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. kofi_mensah"
                required
              />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <PasswordField
            id="password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete={isSignup ? "new-password" : "current-password"}
            hint={isSignup ? "At least 8 characters." : undefined}
          />
          {!isSignup && allowPasswordReset && <Link href={passwordResetHref} className="auth-card__forgot">Forgot password?</Link>}

          {error && <p className="form-msg is-error" role="alert">{error}</p>}
          {info && <p className="form-msg is-info" role="status">{info}</p>}

          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}
          </button>
        </form>

        {allowAccountCreation && (
          <p className="auth-card__switch">
            {isSignup ? (
              <>Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link></>
            ) : (
              <>New here? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></>
            )}
          </p>
        )}
      </div>
    </main>
  );
}
