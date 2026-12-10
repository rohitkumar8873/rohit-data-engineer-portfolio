import { NextResponse, type NextRequest } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|vercel-screenshot|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|headless/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Records one page view. No cookies, no IP stored: only path + a random browser id. */
export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!isSupabaseConfigured || !ua || (BOT.test(ua))) return new NextResponse(null, { status: 204 });
  let body: { path?: unknown; vid?: unknown } = {};
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const path = typeof body.path === "string" ? body.path.slice(0, 200) : "";
  const vid = typeof body.vid === "string" && UUID.test(body.vid) ? body.vid : null;
  if (!path.startsWith("/")) return new NextResponse(null, { status: 400 });
  const { error } = await createPublicClient().rpc("track_view", { p_path: path, p_visitor: vid });
  if (error) console.error("[track]", error.message);
  return new NextResponse(null, { status: 204 });
}
