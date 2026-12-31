"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ShieldCheck, Users, Building2, RefreshCw, Search, Crown,
  Trash2, Pencil, CalendarPlus, Lock, Unlock, KeyRound, X, Check,
} from "lucide-react";

const PLAN_LABEL: Record<string, string> = {
  trial: "Teste grátis", mensal: "Mensal R$ 24,90",
  premium: "Premium R$ 35", anual: "Anual R$ 250",
};
const fmtDate = (v?: string | null) =>
  v ? new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const daysLeft = (v?: string | null) =>
  v ? Math.ceil((+new Date(v) - Date.now()) / 86400000) : null;

export default function AdminPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("users");
  const [search, setSearch] = useState("");
  const [live, setLive] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [editing, setEditing] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const first = useRef(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Acesso negado");
      setData(j); setError(""); setUpdatedAt(new Date());
    } catch (e: any) {
      if (first.current) setError(e.message);
    } finally { setLoading(false); first.current = false; }
  }, []);

  useEffect(() => { load(); }, [load]);
  // Tempo real: atualiza sozinho a cada 5 segundos.
  useEffect(() => {
    if (!live) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [live, load]);

  async function action(body: any, confirmMsg?: string) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    setBusy(body.action + (body.user_id || body.organization_id || ""));
    try {
      const r = await fetch("/api/admin", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) alert(j.error || "Erro");
      else { setEditing(null); await load(); }
    } finally { setBusy(""); }
  }

  const users = useMemo(() =>
    (data?.users || []).filter((u: any) =>
      `${u.full_name} ${u.email} ${u.phone} ${u.organization?.name || ""}`
        .toLowerCase().includes(search.toLowerCase())), [data, search]);

  if (loading)
    return <main className="min-h-screen grid place-items-center bg-slate-50"><RefreshCw className="animate-spin text-blue-600" /></main>;
  if (error)
    return (
      <main className="min-h-screen grid place-items-center bg-slate-50 p-6">
        <div className="max-w-md rounded-3xl border bg-white p-8 text-center shadow-sm">
          <ShieldCheck className="mx-auto text-red-500" size={44} />
          <h1 className="mt-4 text-2xl font-black">Área restrita</h1>
          <p className="mt-2 text-slate-500">{error}</p>
          <p className="mt-3 text-sm text-slate-400">Entre com a conta do administrador e tente de novo.</p>
          <a href="/login?next=/admin" className="mt-5 inline-block rounded-xl bg-blue-600 px-5 py-3 font-bold text-white">Ir para o login</a>
        </div>
      </main>
    );

  const s = data.stats;
  const nav = [["users", "Usuários"], ["overview", "Visão geral"], ["audit", "Histórico"]];

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1300px] flex-wrap items-center justify-between gap-3 px-4 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-lg"><ShieldCheck /></div>
            <div>
              <p className="font-black">CloudZap Admin</p>
              <p className="text-xs font-semibold text-slate-400">
                {live ? "● Atualizando em tempo real" : "Pausado"}
                {updatedAt ? ` · ${updatedAt.toLocaleTimeString("pt-BR")}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm font-bold text-slate-500 sm:block">{data.profile.email}</span>
            <button onClick={() => setLive(!live)} className="rounded-xl border bg-white px-3 py-2.5 text-sm font-bold hover:bg-slate-50">
              {live ? "Pausar" : "Tempo real"}
            </button>
            <button onClick={load} className="rounded-xl border bg-white p-2.5 hover:bg-slate-50"><RefreshCw size={18} /></button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1300px] gap-6 px-4 py-6 lg:grid-cols-[200px_1fr] lg:px-8">
        <aside className="h-fit rounded-2xl border bg-white p-2 shadow-sm">
          {nav.map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              className={"mb-1 w-full rounded-xl px-3 py-3 text-left text-sm font-bold " + (tab === id ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50")}>
              {label}
            </button>
          ))}
        </aside>

        <section>
          {tab === "overview" && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[[Users, "Usuários cadastrados", s.users], [Building2, "Organizações", s.organizations],
                [CalendarPlus, "Novos nas últimas 24h", s.newToday], [Crown, "Assinaturas", s.subscriptions],
                [Check, "Ativas", s.active], [RefreshCw, "Em teste", s.trial],
                [Lock, "Bloqueadas", s.blocked], [X, "Teste vencido", s.expiredTrial]].map(([I, l, v]: any) => (
                <div key={l} className="rounded-2xl border bg-white p-5 shadow-sm">
                  <I className="text-blue-600" /><p className="mt-4 text-sm text-slate-500">{l}</p>
                  <p className="mt-1 text-2xl font-black">{v}</p>
                </div>
              ))}
            </div>
          )}

          {tab === "users" && (
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h1 className="text-xl font-black">Usuários cadastrados ({users.length})</h1>
              <p className="mb-4 text-sm text-slate-500">Novos cadastros aparecem aqui sozinhos, em tempo real.</p>
              <div className="mb-4 flex items-center gap-2 rounded-xl border px-3">
                <Search size={18} className="text-slate-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nome, e-mail, WhatsApp ou empresa"
                  className="w-full bg-transparent py-3 outline-none" />
              </div>
              <div className="space-y-3">
                {users.map((u: any) => {
                  const org = u.organization;
                  const left = daysLeft(org?.trial_ends_at);
                  return (
                    <div key={u.id} className="rounded-2xl border p-4">
                      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-black">{u.full_name || "Sem nome"}</p>
                            {u.is_admin && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-black text-white">ADMIN</span>}
                            {org && <span className={"rounded-full px-2 py-0.5 text-[10px] font-black " + (org.access_status === "active" ? "bg-emerald-50 text-emerald-700" : org.access_status === "blocked" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700")}>
                              {org.access_status === "active" ? "ATIVO" : org.access_status === "blocked" ? "BLOQUEADO" : "TESTE"}
                            </span>}
                          </div>
                          <p className="break-all text-sm text-slate-600">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                          <p className="mt-1 text-xs text-slate-400">
                            {org ? `${org.name} · ${PLAN_LABEL[org.plan] || org.plan || "—"} · vence ${fmtDate(org.trial_ends_at)}${left !== null ? (left >= 0 ? ` (${left} dias)` : ` (vencido há ${-left} dias)`) : ""} · ` : "Sem organização · "}
                            cadastro {fmtDate(u.created_at)} · último acesso {fmtDate(u.last_sign_in_at)}
                          </p>
                        </div>
                        {!u.is_admin && (
                          <div className="flex flex-wrap gap-2">
                            <Btn onClick={() => setEditing({ ...u, organization_name: org?.name || "" })}><Pencil size={14} /> Editar</Btn>
                            {org && <>
                              <Btn primary onClick={() => action({ action: "renew_organization", organization_id: org.id, days: 30, plan: org.plan === "trial" ? "mensal" : org.plan || "mensal", target_type: "organization" })}><CalendarPlus size={14} /> Renovar 30d</Btn>
                              <Btn onClick={() => action({ action: "renew_organization", organization_id: org.id, days: 7, plan: "trial", target_type: "organization" })}>+7d teste</Btn>
                              {org.access_status === "blocked"
                                ? <Btn onClick={() => action({ action: "organization_status", organization_id: org.id, status: "active", target_type: "organization" })}><Unlock size={14} /> Desbloquear</Btn>
                                : <Btn danger onClick={() => action({ action: "organization_status", organization_id: org.id, status: "blocked", target_type: "organization" }, `Bloquear o acesso de ${u.email}?`)}><Lock size={14} /> Bloquear</Btn>}
                            </>}
                            <Btn onClick={() => action({ action: "send_password_reset", email: u.email, target_type: "user" }, `Enviar e-mail de redefinir senha para ${u.email}?`)}><KeyRound size={14} /> Senha</Btn>
                            <Btn danger onClick={() => action({ action: "delete_user", user_id: u.id, target_type: "user" }, `EXCLUIR de vez ${u.email} e todos os dados dele? Não tem volta.`)}><Trash2 size={14} /> Excluir</Btn>
                          </div>
                        )}
                      </div>
                      {editing?.id === u.id && (
                        <form className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
                          onSubmit={(e) => { e.preventDefault(); action({ action: "update_user", user_id: u.id, full_name: editing.full_name, phone: editing.phone, email: editing.email, organization_id: org?.id, organization_name: editing.organization_name, target_type: "user" }); }}>
                          <Field label="Nome" value={editing.full_name} onChange={(v) => setEditing({ ...editing, full_name: v })} />
                          <Field label="WhatsApp" value={editing.phone} onChange={(v) => setEditing({ ...editing, phone: v })} />
                          <Field label="E-mail" value={editing.email} onChange={(v) => setEditing({ ...editing, email: v })} />
                          <Field label="Empresa" value={editing.organization_name} onChange={(v) => setEditing({ ...editing, organization_name: v })} />
                          <div className="flex gap-2 sm:col-span-2">
                            <button className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-black text-white">Salvar</button>
                            <button type="button" onClick={() => setEditing(null)} className="rounded-xl border bg-white px-4 py-2.5 text-sm font-bold">Cancelar</button>
                          </div>
                          {org && (
                            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                              <span className="text-xs font-bold text-slate-500">Renovar plano:</span>
                              {[["trial", 7], ["mensal", 30], ["premium", 30], ["anual", 365]].map(([plan, days]: any) => (
                                <button type="button" key={plan}
                                  onClick={() => action({ action: "renew_organization", organization_id: org.id, days, plan, target_type: "organization" })}
                                  className="rounded-lg border bg-white px-3 py-2 text-xs font-black hover:bg-blue-50">
                                  {PLAN_LABEL[plan]} · {days}d
                                </button>
                              ))}
                            </div>
                          )}
                        </form>
                      )}
                    </div>
                  );
                })}
                {!users.length && <p className="py-8 text-center text-slate-400">Nenhum usuário encontrado.</p>}
              </div>
            </div>
          )}

          {tab === "audit" && (
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h1 className="mb-4 text-xl font-black">Histórico de ações do admin</h1>
              <div className="space-y-2">
                {(data.auditLogs || []).map((l: any) => (
                  <div key={l.id} className="flex flex-wrap justify-between gap-2 rounded-xl border px-4 py-3 text-sm">
                    <span className="font-bold">{l.action}</span>
                    <span className="text-slate-400">{fmtDate(l.created_at)}</span>
                  </div>
                ))}
                {!data.auditLogs?.length && <p className="text-slate-400">Nenhuma ação registrada ainda.</p>}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Btn({ children, onClick, primary, danger }: any) {
  return (
    <button onClick={onClick}
      className={"inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black " +
        (primary ? "bg-blue-600 text-white" : danger ? "border bg-white text-red-600" : "border bg-white text-slate-700 hover:bg-slate-50")}>
      {children}
    </button>
  );
}
function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-slate-500">{label}</span>
      <input value={value || ""} onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border bg-white px-3 py-2.5 outline-none focus:border-blue-500" />
    </label>
  );
}
