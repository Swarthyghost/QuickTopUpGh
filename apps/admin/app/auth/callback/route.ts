import { NextResponse, after } from "next/server";
import { emailEnabled } from "@/lib/emails/send";
import { sendWelcomeOnce } from "@/lib/emails/welcome";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const user = data.user;
      if (user?.email && emailEnabled()) after(() => sendWelcomeOnce(user.id, user.email!));
      return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next"), "/admin"), url.origin));
    }
  }
  return NextResponse.redirect(new URL("/login?error=link&next=%2Fadmin", url.origin));
}
