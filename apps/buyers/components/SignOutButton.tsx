"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "./Icons";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn--outline btn--sm"
      onClick={async () => {
        await createClient().auth.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      <Icon name="logout" size={18} /> Log out
    </button>
  );
}
