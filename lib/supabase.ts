import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseKey, supabaseSecret, supabaseUrl } from "./env";

/** Acts as the current visitor. The database's access rules apply. */
export async function db() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages cannot set cookies while rendering; proxy.ts refreshes the session.
        }
      },
    },
  });
}

/** Bypasses every access rule. Call only after checking permission. */
export function serviceDb() {
  return createClient(supabaseUrl(), supabaseSecret(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Unwraps a Supabase result; a database error becomes an exception, not an empty page. */
export function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(`Database: ${result.error.message}`);
  return result.data as NonNullable<T>;
}
