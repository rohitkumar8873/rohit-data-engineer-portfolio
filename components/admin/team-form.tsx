"use client";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { addEditor } from "@/app/admin/actions/team";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { keepOnSubmit } from "@/lib/use-keep-form";
import { toast } from "./toast";

export function AddEditorForm() {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(addEditor, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast("success", state.message ?? "Added");
      ref.current?.reset();
      router.refresh();
    } else toast("error", state.error);
  }, [state, router]);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form ref={ref} onSubmit={keepOnSubmit(action)} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end" aria-label="Add editor">
      <Field label="Email" error={fe?.email?.[0]}><Input name="email" type="email" required maxLength={254} /></Field>
      <Field label="Name (shown as author)" error={fe?.name?.[0]}><Input name="name" required maxLength={120} /></Field>
      <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Add editor</Button>
    </form>
  );
}
