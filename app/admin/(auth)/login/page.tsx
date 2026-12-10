import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/auth-forms";
import { getStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; signed_out?: string; error?: string }> }) {
  const sp = await searchParams;
  if (!sp.error && (await getStaff())) redirect("/admin/dashboard");
  const notice = sp.reset
    ? "Password updated. Sign in with your new password."
    : sp.signed_out
      ? "You have been signed out."
      : sp.error === "unauthorized"
        ? "Please sign in with an administrator account."
        : undefined;
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">Sign in</h1>
      <p className="mb-6 text-sm text-muted-foreground">Administrator access only.</p>
      <LoginForm next={sp.next} notice={notice} />
    </>
  );
}
