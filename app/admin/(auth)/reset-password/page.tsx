import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/admin/auth-forms";

export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };

export default function ResetPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">Set a new password</h1>
      <p className="mb-6 text-sm text-muted-foreground">Choose a strong password you don&apos;t use elsewhere.</p>
      <ResetPasswordForm />
    </>
  );
}
