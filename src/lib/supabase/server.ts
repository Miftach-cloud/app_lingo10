import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getPublicSupabaseConfig } from "@/lib/config";

export async function createClient() {
  const { url, publishableKey, isConfigured } = getPublicSupabaseConfig();

  if (!isConfigured) {
    throw new Error(
      "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where setting cookies is not allowed.
          // src/proxy.ts handles refreshing session cookies on every request.
        }
      },
    },
  });
}

export type ServerAuthContext =
  | {
      configured: false;
      supabase: null;
      user: null;
    }
  | {
      configured: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      user: User | null;
    };

export async function getServerAuthContext(): Promise<ServerAuthContext> {
  const { isConfigured } = getPublicSupabaseConfig();
  if (!isConfigured) {
    return {
      configured: false,
      supabase: null,
      user: null,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    configured: true,
    supabase,
    user: user ?? null,
  };
}
