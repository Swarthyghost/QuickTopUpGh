import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Set a new password — QuickTopUpGh" };

// The reset email link (via /auth/confirm) signs the user in, then lands here.
export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password");
  return <ResetPasswordForm email={user.email ?? ""} />;
}
