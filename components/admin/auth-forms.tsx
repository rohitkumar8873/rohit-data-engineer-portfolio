"use client";
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, Mail, KeyRound } from "lucide-react";
import { login, requestPasswordReset } from "@/app/admin/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-5">
      {notice && <p className="rounded-lg border border-border bg-secondary p-3 text-sm">{notice}</p>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="username" />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" required autoComplete="current-password" />
      </Field>
      {state && !state.ok && (
        <p className="text-sm text-red-500" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <LogIn />} Sign in
      </Button>
      <p className="text-center text-sm">
        <Link href="/admin/forgot-password" className="text-violet-500 hover:underline">
          Forgot password?
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm({ linkError }: { linkError?: boolean }) {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  if (state?.ok) return <p className="text-sm" role="status">{state.message}</p>;
  return (
    <form action={action} className="space-y-5">
      {linkError && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          That reset link is invalid or has expired. Request a new one below.
        </p>
      )}
      <Field label="Registered email">
        <Input name="email" type="email" required autoComplete="email" />
      </Field>
      {state && !state.ok && <p className="text-sm text-red-500" role="alert">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Mail />} Send reset link
      </Button>
      <p className="text-center text-sm">
        <Link href="/admin/login" className="text-violet-500 hover:underline">Back to login</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      // Support implicit-flow links (#access_token=...) as well as cookie sessions.
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const at = hash.get("access_token");
      const rt = hash.get("refresh_token");
      if (at && rt) {
        await supabase.auth.setSession({ access_token: at, refresh_token: rt });
        window.history.replaceState(null, "", window.location.pathname);
      }
      const { data } = await supabase.auth.getUser();
      setReady(data.user ? "yes" : "no");
    })();
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    const confirm = String(fd.get("confirm") ?? "");
    setError(null);
    if (password.length < 10) return setError("Use at least 10 characters.");
    if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) return setError("Use upper-case, lower-case letters and a number.");
    if (password !== confirm) return setError("Passwords do not match.");
    setPending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setPending(false);
      return setError(error.message);
    }
    await supabase.auth.signOut();
    router.replace("/admin/login?reset=1");
  }

  if (ready === "checking") return <Loader2 className="mx-auto animate-spin" />;
  if (ready === "no")
    return (
      <p className="text-sm">
        This page needs a valid reset link.{" "}
        <Link href="/admin/forgot-password" className="text-violet-500 hover:underline">Request a new one</Link>.
      </p>
    );
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="New password" hint="At least 10 characters with upper-case, lower-case and a number.">
        <Input name="password" type="password" required minLength={10} autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password">
        <Input name="confirm" type="password" required minLength={10} autoComplete="new-password" />
      </Field>
      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <KeyRound />} Save new password
      </Button>
    </form>
  );
}
