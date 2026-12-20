import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(url && key);

let browser: SupabaseClient | null = null;
/** One signed-in client per browser tab. */
export const browserClient = () => (configured ? (browser ??= createClient(url!, key!)) : null);

/** Server client. Pass a user's access token to act as that user. */
export const serverClient = (token?: string) =>
  configured
    ? createClient(url!, key!, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
      })
    : null;
