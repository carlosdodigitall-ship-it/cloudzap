import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
export const runtime = "nodejs";
// Status is polled from OpenWA in real time; this webhook is optional and
// fail-closed: it only accepts calls carrying the shared secret.
export async function POST(request: Request) {
  const secret = process.env.OPENWA_WEBHOOK_SECRET;
  if (!secret || request.headers.get("x-webhook-secret") !== secret)
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  try {
    const body: any = await request.json().catch(() => ({}));
    const id = body?.sessionId || body?.data?.sessionId;
    const raw = String(body?.status || body?.data?.status || "").toLowerCase();
    const status = raw === "ready" ? "connected" : ["disconnected", "failed"].includes(raw) ? "disconnected" : null;
    if (id && status) {
      const admin = createAdminClient();
      await admin.from("whatsapp_instances").update({ status, qr_code: null, updated_at: new Date().toISOString() }).eq("instance_id", id);
    }
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ ok: true }); }
}
export async function GET() { return NextResponse.json({ ok: true }); }
