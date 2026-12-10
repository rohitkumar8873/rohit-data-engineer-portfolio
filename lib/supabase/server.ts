import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/** Supabase client bound to the current request's auth cookies (RLS applies as that user). */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are refreshed by proxy.ts instead.
        }
      },
    },
  });
}

/**
 * Anonymous client with no cookies. Used for public pages so that they only
 * ever see what RLS allows the public to see (published content).
 * Not for writes: inserts (contact, suggestions, analytics) are POSTs, which Next never caches.
 */
export function createPublicClient() {
  return createPlainClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Cached with the page (ISR). Admin saves revalidate the whole site.
    global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 300, tags: ["content"] } }) },
  });
}
