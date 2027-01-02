import type { WhatsAppProvider, WhatsAppSendInput } from "./provider";
import { normalizeWhatsAppPhone } from "./provider";

export type OpenWAConfig = { baseUrl?: string; apiKey?: string };
type Session = {
  id: string; name: string; status: string; phone?: string | null;
  pushName?: string | null; lastError?: string | null; engineLoaded?: boolean;
};
export class OpenWAError extends Error {
  status: number; code?: string;
  constructor(message: string, status = 502, code?: string) { super(message); this.status = status; this.code = code; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function openWAConfigured() {
  return Boolean(process.env.OPENWA_API_URL?.trim() && process.env.OPENWA_API_KEY?.trim());
}
export function openWASessionName(organizationId: string) {
  const prefix = (process.env.OPENWA_SESSION_PREFIX || "cloudzap").replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 12) || "cloudzap";
  return `${prefix}-${organizationId.replace(/-/g, "").slice(0, 32)}`.slice(0, 50);
}
function apiBase(raw: string) {
  let url: URL;
  try { url = new URL(raw); } catch { throw new OpenWAError("OPENWA_API_URL inválida no servidor.", 503, "OPENWA_NOT_CONFIGURED"); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw new OpenWAError("OPENWA_API_URL deve ser uma URL http(s) sem credenciais embutidas.", 503, "OPENWA_NOT_CONFIGURED");
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:" && !local)
    throw new OpenWAError("OPENWA_API_URL precisa usar HTTPS em produção.", 503, "OPENWA_NOT_CONFIGURED");
  url.pathname = url.pathname.replace(/\/+$/, "").replace(/\/api$/, "") + "/api";
  url.search = ""; url.hash = "";
  return url.toString().replace(/\/$/, "");
}
/** Server-only OpenWA client. The API key never reaches the browser. */
export class OpenWAProvider implements WhatsAppProvider {
  private readonly baseUrl: string; private readonly apiKey: string;
  constructor(config: OpenWAConfig = {}) {
    const raw = config.baseUrl || process.env.OPENWA_API_URL || "";
    this.apiKey = config.apiKey || process.env.OPENWA_API_KEY || "";
    if (!raw || !this.apiKey)
      throw new OpenWAError("OpenWA não configurado no servidor. Defina OPENWA_API_URL e OPENWA_API_KEY.", 503, "OPENWA_NOT_CONFIGURED");
    this.baseUrl = apiBase(raw);
  }
  private async request<T = any>(path: string, init: RequestInit = {}, timeoutMs = 20000): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        ...init, cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json", "X-API-Key": this.apiKey, ...(init.headers || {}) },
      });
      const body: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        const raw = body?.message || body?.error?.message || body?.error || `OpenWA retornou HTTP ${res.status}`;
        const message = Array.isArray(raw) ? raw.join(", ") : String(raw);
        throw new OpenWAError(message.slice(0, 300), res.status, body?.code || body?.error?.code);
      }
      return body as T;
    } catch (e: any) {
      if (e instanceof OpenWAError) throw e;
      if (e?.name === "AbortError") throw new OpenWAError("OpenWA demorou para responder. Tente novamente.", 504, "OPENWA_TIMEOUT");
      throw new OpenWAError("Não foi possível alcançar o servidor OpenWA. Confira OPENWA_API_URL e se ele está no ar.", 503, "OPENWA_UNREACHABLE");
    } finally { clearTimeout(timer); }
  }
  private async findByName(name: string): Promise<Session | null> {
    const rows = await this.request<Session[]>(`/sessions?name=${encodeURIComponent(name)}`);
    return Array.isArray(rows) ? rows.find((s) => s.name === name) || null : null;
  }
  private async resolve(sessionIdOrName?: string): Promise<Session | null> {
    if (!sessionIdOrName) return null;
    if (UUID.test(sessionIdOrName)) {
      try { return await this.request<Session>(`/sessions/${encodeURIComponent(sessionIdOrName)}`); }
      catch (e: any) { if (e?.status === 404) return null; throw e; }
    }
    return this.findByName(sessionIdOrName);
  }
  private async ensure(sessionName: string): Promise<Session> {
    const existing = await this.resolve(sessionName);
    if (existing) return existing;
    if (UUID.test(sessionName)) throw new OpenWAError("Sessão OpenWA não encontrada. Conecte novamente.", 404, "OPENWA_SESSION_NOT_FOUND");
    try {
      return await this.request<Session>("/sessions", {
        method: "POST",
        body: JSON.stringify({ name: sessionName, config: { minGapMs: 3000, maxPerHour: 60, linkPreview: false } }),
      }, 30000);
    } catch (e: any) {
      if (e?.status === 409) { const raced = await this.findByName(sessionName); if (raced) return raced; }
      throw e;
    }
  }
  private async startIfNeeded(session: Session): Promise<Session> {
    if (["ready", "qr_ready", "initializing", "authenticating"].includes(session.status)) return session;
    try {
      return await this.request<Session>(`/sessions/${encodeURIComponent(session.id)}/start`, { method: "POST" }, 60000);
    } catch (e: any) {
      // A concurrent connect may have started it first; re-read real state.
      const current = await this.resolve(session.id).catch(() => null);
      if (current && ["ready", "qr_ready", "initializing", "authenticating"].includes(current.status)) return current;
      throw e;
    }
  }
  private shape(s: Session) {
    const connected = s.status === "ready";
    return {
      ...s, connected, sessionId: s.id, instanceId: s.id,
      status: connected ? "connected" : s.status === "qr_ready" ? "waiting_qr" : s.status,
      rawStatus: s.status, phone: s.phone || null,
    };
  }
  async createInstance(sessionName?: string) {
    if (!sessionName) throw new OpenWAError("Nome da sessão OpenWA ausente.", 400);
    return this.shape(await this.startIfNeeded(await this.ensure(sessionName)));
  }
  async getStatus(sessionIdOrName?: string) {
    const s = await this.resolve(sessionIdOrName);
    if (!s) return { connected: false, status: "disconnected", rawStatus: "not_created", phone: null, sessionId: null };
    return this.shape(s);
  }
  async getQr(sessionName?: string) {
    if (!sessionName) throw new OpenWAError("Nome da sessão OpenWA ausente.", 400);
    let s = await this.startIfNeeded(await this.ensure(sessionName));
    if (s.status === "ready") return { ...this.shape(s), qr: null };
    // QR generation is asynchronous after start; brief server-side wait, no fake QR.
    for (let i = 0; i < 8; i++) {
      try {
        const data = await this.request<{ qrCode: string; status: string }>(`/sessions/${encodeURIComponent(s.id)}/qr`);
        if (data?.qrCode) return { ...this.shape({ ...s, status: data.status || "qr_ready" }), qr: data.qrCode };
      } catch (e: any) {
        if (![400, 404, 409].includes(e?.status)) throw e;
      }
      await new Promise((r) => setTimeout(r, 1000));
      s = (await this.resolve(s.id)) || s;
      if (s.status === "ready") return { ...this.shape(s), qr: null };
      if (["failed", "action_required"].includes(s.status)) break;
    }
    return { ...this.shape(s), qr: null, status: s.status === "ready" ? "connected" : "waiting_qr" };
  }
  async sendMessage(input: WhatsAppSendInput, sessionIdOrName?: string) {
    const phone = normalizeWhatsAppPhone(input.to);
    if (!/^\d{10,15}$/.test(phone)) throw new OpenWAError("Informe um número de WhatsApp válido com DDD.", 400);
    if (!input.message.trim() || input.message.length > 4096) throw new OpenWAError("Mensagem vazia ou longa demais.", 400);
    const s = await this.resolve(sessionIdOrName);
    if (!s) throw new OpenWAError("WhatsApp não conectado. Escaneie o QR Code primeiro.", 409, "OPENWA_NOT_CONNECTED");
    if (s.status !== "ready") throw new OpenWAError("WhatsApp não está pronto para enviar. Reconecte pelo QR Code.", 409, "OPENWA_NOT_CONNECTED");
    const result = await this.request<any>(`/sessions/${encodeURIComponent(s.id)}/messages/send-text`, {
      method: "POST",
      body: JSON.stringify({ chatId: `${phone}@c.us`, text: input.message, linkPreview: false }),
    }, 45000);
    return { success: true, messageId: result?.messageId || result?.id };
  }
  async deleteInstance(sessionIdOrName?: string) {
    const s = await this.resolve(sessionIdOrName);
    if (!s) return { disconnected: true };
    try { await this.request(`/sessions/${encodeURIComponent(s.id)}/logout`, { method: "POST" }, 45000); }
    catch { await this.request(`/sessions/${encodeURIComponent(s.id)}/stop`, { method: "POST" }, 30000).catch(() => null); }
    return { disconnected: true };
  }
  async configureWebhook() { return { ok: false, reason: "Status é consultado em tempo real; webhook OpenWA não é necessário para o fluxo de QR/cobrança." }; }
}
