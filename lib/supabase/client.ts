import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://sqeseadczserwzipwiju.supabase.co";

const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_-XItK3jsbobRAS0ENKOh0g_-xCzWF1v";

export function createClient() {
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error("Configuração do Supabase ausente.");
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
