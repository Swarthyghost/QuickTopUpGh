"use server";

import { cookies } from "next/headers";
import { audit, getStaffIdentity } from "@/lib/admin/auth";
import { PIN_COOKIE, PIN_TTL_SECONDS, signPinToken } from "@/lib/admin/pin";
import { safeNext } from "@/lib/safe-next";
import { createAdminClient } from "@/lib/supabase/admin";

export type PinResult = { ok: boolean; message: string; redirectTo?: string };

// Easy-to-guess PINs are refused when choosing a PIN.
const WEAK = new Set(["1234", "4321", "0123", "3210", "1122", "1212", "6969", "1004", "2580", "0852", "1010", "2000", "1111"]);
const isWeak = (pin: string) =>
  WEAK.has(pin) || /^(\d)\1{3}$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin) ||
  /^(19|20)\d\d$/.test(pin); // years (birth years, etc.) are among the first guesses

async function grant(userId: string) {
  (await cookies()).set(PIN_COOKIE, await signPinToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: PIN_TTL_SECONDS,
  });
}

export async function setPin(pin: string, confirm: string, next: string | null): Promise<PinResult> {
  const staff = await getStaffIdentity();
  if (!staff) return { ok: false, message: "Staff only." };
  if (!/^\d{4}$/.test(pin)) return { ok: false, message: "Your PIN must be exactly 4 digits." };
  if (pin !== confirm) return { ok: false, message: "The two PINs don't match." };
  if (isWeak(pin)) return { ok: false, message: "That PIN is too easy to guess (no sequences, repeats or years). Choose a less obvious one." };

  const { data, error } = await createAdminClient().rpc("set_staff_pin", { p_user: staff.id, p_pin: pin });
  if (error) return { ok: false, message: "Couldn't save your PIN. Please try again." };
  if (data === "exists") return { ok: false, message: "You already have a PIN. Enter it instead." };
  if (data !== "ok") return { ok: false, message: "Couldn't save your PIN." };

  await audit({ admin: staff, action: "staff.pin_set", entity: "staff", entityId: staff.id });
  await grant(staff.id);
  return { ok: true, message: "PIN set.", redirectTo: safeNext(next, "/admin") };
}

export async function verifyPin(pin: string, next: string | null): Promise<PinResult> {
  const staff = await getStaffIdentity();
  if (!staff) return { ok: false, message: "Staff only." };

  const { data, error } = await createAdminClient().rpc("verify_staff_pin", { p_user: staff.id, p_pin: pin });
  if (error) return { ok: false, message: "Couldn't check your PIN. Please try again." };
  if (data === "ok") {
    await grant(staff.id);
    return { ok: true, message: "Unlocked.", redirectTo: safeNext(next, "/admin") };
  }
  if (data === "locked") {
    await audit({ admin: staff, action: "staff.pin_locked", entity: "staff", entityId: staff.id, reason: "Too many wrong PIN attempts" });
    return { ok: false, message: "Too many wrong tries. PIN entry is locked for 15 minutes." };
  }
  if (data === "not_set") return { ok: false, message: "You haven't set a PIN yet.", redirectTo: "/admin-pin" };
  return { ok: false, message: "Wrong PIN. Please try again." };
}

// "Lock admin": forget the PIN on this device; the next admin visit asks for it again.
export async function lockAdmin(): Promise<void> {
  (await cookies()).delete(PIN_COOKIE);
}
