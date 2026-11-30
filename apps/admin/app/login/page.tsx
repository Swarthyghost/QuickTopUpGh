import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import "./login.css";

export const metadata = { title: "Admin login — QuickTopUpGh", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  const buyersUrl = (process.env.NEXT_PUBLIC_BUYERS_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  return (
    <div className="admin-login">
      <Suspense>
        <AuthForm
          mode="login"
          defaultNext="/admin"
          allowAccountCreation={false}
          passwordResetHref={`${buyersUrl}/forgot-password`}
        />
      </Suspense>
    </div>
  );
}
