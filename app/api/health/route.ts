import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, SITE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Setup diagnostics without exposing secrets. */
export async function GET() {
  const result: Record<string, unknown> = {
    supabaseConfigured: isSupabaseConfigured,
    siteUrlSet: SITE_URL !== "http://localhost:3000",
    database: "unknown",
  };
  if (isSupabaseConfigured) {
    try {
      const { error } = await createPublicClient().from("site_settings").select("id").limit(1);
      if (!error) result.database = "ok";
      else if (/does not exist|schema cache/i.test(error.message)) result.database = "tables_missing_run_setup_sql";
      else if (/api key|jwt|apikey/i.test(error.message)) result.database = "invalid_api_key";
      else {
        result.database = "error";
        result.errorCode = error.code ?? null;
        result.errorHint = String(error.message ?? "").slice(0, 120);
      }
    } catch (e) {
      result.database = "unreachable_or_paused";
      result.errorHint = e instanceof Error ? e.message.slice(0, 120) : null;
    }
  } else {
    result.database = "env_vars_missing_redeploy_after_adding";
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
