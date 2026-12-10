"use client";
import { keepOnSubmit } from "@/lib/use-keep-form";
import { useActionState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { sendContactMessage } from "@/app/actions/contact";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  if (state?.ok)
    return (
      <div className="flex flex-col items-center py-10 text-center" role="status">
        <CheckCircle2 className="mb-4 h-12 w-12 text-emerald-500" />
        <p className="font-medium">{state.message}</p>
      </div>
    );
  return (
    <form onSubmit={keepOnSubmit(action)} className="space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" error={fe?.name?.[0]}>
          <Input name="name" required maxLength={120} autoComplete="name" />
        </Field>
        <Field label="Email" error={fe?.email?.[0]}>
          <Input name="email" type="email" required maxLength={254} autoComplete="email" />
        </Field>
      </div>
      <Field label="Subject (optional)">
        <Input name="subject" maxLength={200} />
      </Field>
      <Field label="Message" error={fe?.message?.[0]}>
        <Textarea name="message" required rows={6} maxLength={5000} />
      </Field>
      <div aria-hidden className="hidden">
        <label>
          Leave this empty <input name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state && !state.ok && <p className="text-sm text-red-500" role="alert">{state.error}</p>}
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader2 className="animate-spin" /> : <Send />} Send message
      </Button>
    </form>
  );
}
