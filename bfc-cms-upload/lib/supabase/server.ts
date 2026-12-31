import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { Database } from "@/lib/supabase/database.types";

export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseConfig();

  return createServerClient<Database>(url, publishableKey, {
    // Cookie refreshes are written by proxy.ts; Server Components are read-only.
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
    },
  });
}
