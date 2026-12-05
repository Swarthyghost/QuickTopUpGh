import { AuthForm } from "@/components/AuthForm";
import "./login.css";

export const metadata = { title: "Admin login — QuickTopUpGh", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialNext = typeof params.next === "string" ? params.next : undefined;
  const initialError = typeof params.error === "string" ? params.error : undefined;
  const buyersUrl = (process.env.NEXT_PUBLIC_BUYERS_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  return (
    <div className="admin-login">
      <AuthForm
        mode="login"
        defaultNext="/admin"
        initialNext={initialNext}
        initialError={initialError}
        allowAccountCreation={false}
        passwordResetHref={`${buyersUrl}/forgot-password`}
      />
    </div>
  );
}
