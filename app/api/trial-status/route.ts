import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isTrialExpired, trialDaysLeft } from "@/lib/trial";
export const dynamic = "force-dynamic";
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  const { data: member } = await supabase.from("organization_members")
    .select("organizations(access_status,trial_ends_at,created_at)")
    .eq("user_id", user.id).limit(1).maybeSingle();
  const org: any = Array.isArray(member?.organizations) ? member.organizations[0] : member?.organizations;
  const serverNow = new Date();
  return NextResponse.json({
    accessStatus: org?.access_status ?? null,
    trialEndsAt: org?.trial_ends_at ?? null,
    serverNow: serverNow.toISOString(),
    daysLeft: org?.access_status === "trial" ? trialDaysLeft(org.trial_ends_at, serverNow) : null,
    expired: org?.access_status === "trial" && isTrialExpired(org.trial_ends_at, serverNow),
  }, { headers: { "Cache-Control": "no-store" } });
}
