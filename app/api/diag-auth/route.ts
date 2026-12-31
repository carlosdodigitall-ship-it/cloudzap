import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://sqeseadczserwzipwiju.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_-XItK3jsbobRAS0ENKOh0g_-xCzWF1v";
  const store = await cookies();
  const supabase = createServerClient(url, key, {
    cookies: { getAll: () => store.getAll(), setAll: () => {} },
  });
  const claims = await supabase.auth.getClaims();
  const user = await supabase.auth.getUser();
  return NextResponse.json({
    urlHost: new URL(url).host,
    urlFromEnv: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    keyFromEnv: Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    keyPrefix: key.slice(0, 22),
    cookieNames: store.getAll().map((c) => c.name),
    claimsSub: claims.data?.claims?.sub || null,
    claimsError: claims.error?.message || null,
    userId: user.data?.user?.id || null,
    userError: user.error?.message || null,
  });
}
