"use client";
import { keepOnSubmit } from "@/lib/use-keep-form";
import { useActionState, useState } from "react";
import { CheckCircle2, Lightbulb, Loader2, Send } from "lucide-react";
import { sendSuggestion } from "@/app/actions/suggestion";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import type { SuggestionTarget } from "@/lib/types";

const NOUN: Record<SuggestionTarget, string> = { note: "note", blog: "article", project: "project" };

/** "Suggest an improvement" box shown under every published note, blog post and project. */
export function SuggestionBox({ type, id }: { type: SuggestionTarget; id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(sendSuggestion, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <section className="glass mt-12 rounded-2xl p-6" aria-labelledby="suggest-heading">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500/10 text-amber-500"><Lightbulb className="h-5 w-5" /></span>
        <div className="mr-auto">
          <h2 id="suggest-heading" className="font-semibold">Have a suggestion?</h2>
          <p className="text-sm text-muted-foreground">Spotted a mistake or have an idea to improve this {NOUN[type]}? Let me know.</p>
        </div>
        {!open && !state?.ok && (
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>Suggest an improvement</Button>
        )}
      </div>
      {state?.ok ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400" role="status">
          <CheckCircle2 className="h-4 w-4" /> {state.message}
        </p>
      ) : (
        open && (
          <form onSubmit={keepOnSubmit(action)} className="mt-5 space-y-4" noValidate>
            <input type="hidden" name="content_type" value={type} />
            <input type="hidden" name="content_id" value={id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" error={fe?.name?.[0]}><Input name="name" required maxLength={120} autoComplete="name" /></Field>
              <Field label="Email (optional, if you'd like a reply)" error={fe?.email?.[0]}><Input name="email" type="email" maxLength={254} autoComplete="email" /></Field>
            </div>
            <Field label="Your suggestion" error={fe?.message?.[0]}><Textarea name="message" required rows={4} maxLength={3000} /></Field>
            <div aria-hidden className="hidden">
              <label>Leave this empty <input name="company_website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            {state && !state.ok && <p className="text-sm text-red-500" role="alert">{state.error}</p>}
            <p className="text-xs text-muted-foreground">Suggestions are private and only visible to Rohit.</p>
            <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Send />} Send suggestion</Button>
          </form>
        )
      )}
    </section>
  );
}
