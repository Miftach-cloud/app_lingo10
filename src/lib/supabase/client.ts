import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseConfig } from "@/lib/config";

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseConfig().isConfigured;
}

export function createClient() {
  const { url, publishableKey, isConfigured } = getPublicSupabaseConfig();

  if (!isConfigured) {
    throw new Error(
      "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local.",
    );
  }

  return createBrowserClient(url, publishableKey);
}
