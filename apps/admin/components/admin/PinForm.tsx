"use client";

import { LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { setPin, verifyPin } from "@/app/admin-pin/actions";
import { Button } from "./ui/button";
import { cn } from "./ui/cn";

const pinInput =
  "h-14 w-full rounded-xl border border-border bg-card text-center text-3xl tracking-[0.6em] outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/30";

// Second step of admin login: choose a PIN once, then enter it (valid 12 hours per device).
export function PinForm({ mode, locked, username, next }: { mode: "set" | "enter"; locked: boolean; username: string; next: string | null }) {
  const [pin, setPinValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(locked ? "Too many wrong tries. PIN entry is locked for 15 minutes." : "");
  const [pending, start] = useTransition();
  const pinRef = useRef<HTMLInputElement>(null);
  const isSet = mode === "set";
  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

  function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    start(async () => {
      const res = isSet ? await setPin(pin, confirm, next) : await verifyPin(pin, next);
      if (res.ok && res.redirectTo) {
        window.location.assign(res.redirectTo);
        return;
      }
      setError(res.message);
      setPinValue("");
      setConfirm("");
      pinRef.current?.focus();
    });
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-card border border-border bg-card p-6 shadow-2xl">
        <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
          {isSet ? <ShieldCheck className="size-6" /> : <LockKeyhole className="size-6" />}
        </span>
        <h1 className="mt-4 text-xl font-bold">{isSet ? "Set your admin PIN" : "Enter your admin PIN"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isSet
            ? `Hi ${username}. Choose a 4-digit PIN. You'll enter it after logging in, and it stays valid for 12 hours on this device.`
            : `Hi ${username}. Enter your 4-digit PIN to open the admin.`}
        </p>

        <label className="mt-5 block text-xs font-semibold text-muted-foreground" htmlFor="pin">{isSet ? "New PIN" : "PIN"}</label>
        <input
          ref={pinRef} id="pin" className={cn(pinInput, "mt-1.5")} type="password" inputMode="numeric" autoComplete="off"
          maxLength={4} pattern="\d{4}" value={pin} onChange={(e) => setPinValue(digits(e.target.value))} autoFocus disabled={pending}
        />
        {isSet && (
          <>
            <label className="mt-3 block text-xs font-semibold text-muted-foreground" htmlFor="pin-confirm">Confirm PIN</label>
            <input
              id="pin-confirm" className={cn(pinInput, "mt-1.5")} type="password" inputMode="numeric" autoComplete="off"
              maxLength={4} pattern="\d{4}" value={confirm} onChange={(e) => setConfirm(digits(e.target.value))} disabled={pending}
            />
          </>
        )}

        {error && <p role="alert" className="mt-3 rounded-lg bg-danger/15 px-3 py-2 text-sm font-medium text-danger">{error}</p>}

        <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" disabled={pending || pin.length !== 4 || (isSet && confirm.length !== 4)}>
          {pending ? "Checking…" : isSet ? "Save PIN & continue" : "Unlock admin"}
        </Button>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          {isSet ? "Avoid obvious PINs like 1234, 0000 or a birth year." : "Forgot your PIN? The owner can reset it in Supabase."}{" "}
          <Link href="/" className="font-semibold underline">Back to site</Link>
        </p>
      </form>
    </main>
  );
}
