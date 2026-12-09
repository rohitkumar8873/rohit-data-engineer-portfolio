import type { Metadata } from "next";
import { ForgotForm } from "@/components/admin/auth-forms";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">Forgot password</h1>
      <p className="mb-6 text-sm text-muted-foreground">We&apos;ll email you a secure link to set a new password.</p>
      <ForgotForm linkError={error === "link_invalid"} />
    </>
  );
}
