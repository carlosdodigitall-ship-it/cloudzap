import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getWhatsAppProvider, getWhatsAppProviderName, openWASessionName } from "@/lib/whatsapp";

export type WhatsAppRow = Record<string, any>;
export async function requireOrganization() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autenticado.", status: 401 as const };
  const { data: member } = await supabase.from("organization_members")
    .select("organization_id").eq("user_id", user.id).limit(1).maybeSingle();
  if (!member) return { error: "Organização não encontrada.", status: 400 as const };
  return { user, organizationId: member.organization_id as string, admin: createAdminClient() };
}
export async function getInstanceRow(admin: any, organizationId: string) {
  const { data } = await admin.from("whatsapp_instances").select("*")
    .eq("organization_id", organizationId).maybeSingle();
  return data as WhatsAppRow | null;
}
/** One isolated session per organization. Client-supplied instance ids/tokens are never accepted. */
export async function ensureInstanceRow(admin: any, organizationId: string) {
  const providerName = getWhatsAppProviderName();
  let row = await getInstanceRow(admin, organizationId);
  if (providerName === "openwa") {
    const sessionName = openWASessionName(organizationId);
    if (!row) {
      const { data, error } = await admin.from("whatsapp_instances").insert({
        name: "WhatsApp Principal", organization_id: organizationId, provider: "openwa",
        instance_id: sessionName, token: null, client_token: null, status: "connecting", qr_code: null,
      }).select("*").single();
      if (error) {
        // Concurrent connect created it first.
        row = await getInstanceRow(admin, organizationId);
        if (!row) throw error;
      } else row = data;
    } else if (row.provider !== "openwa") {
      const { data, error } = await admin.from("whatsapp_instances").update({
        provider: "openwa", instance_id: sessionName, token: null, client_token: null,
        status: "connecting", phone: null, qr_code: null, updated_at: new Date().toISOString(),
      }).eq("id", row.id).select("*").single();
      if (error) throw error;
      row = data;
    }
    return row!;
  }
  if (!row) throw new Error("Conecte o WhatsApp primeiro.");
  return row;
}
export function providerForRow(row: WhatsAppRow) {
  return getWhatsAppProvider({
    instanceId: row.instance_id,
    token: row.provider === "openwa" ? undefined : row.token || process.env.ZAPI_TOKEN,
    clientToken: row.provider === "openwa" ? undefined : row.client_token || process.env.ZAPI_CLIENT_TOKEN,
  }, row.provider);
}
export async function syncRow(admin: any, row: WhatsAppRow, remote: any) {
  const connected = remote?.connected === true || remote?.status === "connected" || remote?.rawStatus === "ready";
  const status = connected ? "connected" : String(remote?.status || "disconnected");
  const patch: Record<string, any> = {
    status, phone: remote?.phone || (connected ? row.phone : null),
    qr_code: null, updated_at: new Date().toISOString(),
  };
  // Persist OpenWA UUID once known; session name remains deterministic fallback.
  if (row.provider === "openwa" && remote?.sessionId) patch.instance_id = remote.sessionId;
  const { data } = await admin.from("whatsapp_instances").update(patch).eq("id", row.id).select("*").single();
  return data || { ...row, ...patch };
}
export function publicStatus(row: WhatsAppRow | null, remote: any, configured = true) {
  const connected = remote?.connected === true || remote?.status === "connected";
  return {
    ok: true, connected, configured,
    status: connected ? "connected" : remote?.status || row?.status || "disconnected",
    rawStatus: remote?.rawStatus || null,
    phone: remote?.phone || row?.phone || null,
    provider: row?.provider || getWhatsAppProviderName(),
  };
}
