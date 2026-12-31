import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Único administrador do CloudZap. Definido por e-mail (login normal do
// Supabase), nunca por senha no código. Pode ser trocado pela variável
// ADMIN_EMAIL na Vercel sem mexer no código.
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "carlosdodigitall@gmail.com")
  .trim()
  .toLowerCase();

const PLANS = ["trial", "mensal", "premium", "anual"];

type Ctx =
  | { ok: true; user: any; admin: any }
  | { ok: false; response: NextResponse };

async function getAdmin(): Promise<Ctx> {
  const auth = await createClient();
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user)
    return {
      ok: false,
      response: NextResponse.json({ error: "Não autenticado" }, { status: 401 }),
    };
  // Trava principal: só o e-mail do dono. is_admin no banco sozinho NÃO
  // libera (a policy antiga de profiles permitia o próprio usuário se
  // marcar admin; isso está corrigido na migration 20261231_admin_panel).
  if ((user.email || "").trim().toLowerCase() !== ADMIN_EMAIL)
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Acesso de administrador negado" },
        { status: 403 }
      ),
    };
  let admin: any;
  try {
    admin = createAdminClient();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY não configurada no projeto da Vercel que serve o domínio. Configure e faça redeploy.",
        },
        { status: 503 }
      ),
    };
  }
  // Garante o papel no banco e remove admin de qualquer outra conta.
  await admin
    .from("profiles")
    .upsert({ id: user.id, is_admin: true }, { onConflict: "id" });
  await admin
    .from("profiles")
    .update({ is_admin: false })
    .eq("is_admin", true)
    .neq("id", user.id);
  return { ok: true, user, admin };
}

async function listAllAuthUsers(admin: any) {
  const users: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) throw error;
    users.push(...(data?.users || []));
    if (!data?.users || data.users.length < 1000) break;
  }
  return users;
}

async function audit(admin: any, user: any, action: string, body: any) {
  const { target_type, ...details } = body || {};
  await admin.from("admin_audit_logs").insert({
    admin_user_id: user.id,
    action,
    target_type: target_type || action,
    target_id:
      body?.organization_id || body?.user_id || body?.subscription_id || null,
    details,
  });
}

export async function GET() {
  try {
    const ctx = await getAdmin();
    if (!ctx.ok) return ctx.response;
    const { user, admin } = ctx;

    const [authUsers, orgRes, profRes, subRes, sugRes, logRes] =
      await Promise.all([
        listAllAuthUsers(admin),
        admin
          .from("organizations")
          .select(
            "id,name,owner_id,access_status,trial_ends_at,subscription_plan_code,subscription_status,activated_at,created_at"
          )
          .order("created_at", { ascending: false })
          .limit(1000),
        admin
          .from("profiles")
          .select("id,full_name,phone,is_admin,created_at")
          .order("created_at", { ascending: false })
          .limit(1000),
        admin
          .from("billing_subscriptions")
          .select(
            "id,organization_id,plan_code,status,current_period_end,cancel_at_period_end,created_at"
          )
          .order("created_at", { ascending: false })
          .limit(1000),
        admin
          .from("suggestions")
          .select(
            "id,organization_id,user_id,title,category,status,admin_response,created_at"
          )
          .order("created_at", { ascending: false })
          .limit(100),
        admin
          .from("admin_audit_logs")
          .select("id,action,target_type,target_id,details,created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    const orgs = orgRes.data || [];
    const profiles = profRes.data || [];
    const profileById = new Map(profiles.map((p: any) => [p.id, p]));
    const orgByOwner = new Map<string, any>();
    for (const o of orgs) if (!orgByOwner.has(o.owner_id)) orgByOwner.set(o.owner_id, o);
    const emailById = new Map(authUsers.map((u: any) => [u.id, u.email || ""]));

    const users = authUsers
      .map((u: any) => {
        const p: any = profileById.get(u.id) || {};
        const org = orgByOwner.get(u.id) || null;
        return {
          id: u.id,
          email: u.email || "",
          full_name: p.full_name || u.user_metadata?.full_name || "",
          phone: p.phone || u.user_metadata?.phone || "",
          is_admin: (u.email || "").toLowerCase() === ADMIN_EMAIL,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at || null,
          email_confirmed_at: u.email_confirmed_at || null,
          organization: org
            ? {
                id: org.id,
                name: org.name,
                access_status: org.access_status,
                plan: org.subscription_plan_code,
                subscription_status: org.subscription_status,
                trial_ends_at: org.trial_ends_at,
              }
            : null,
        };
      })
      .sort(
        (a: any, b: any) =>
          +new Date(b.created_at) - +new Date(a.created_at)
      );

    const now = Date.now();
    const stats = {
      users: users.length,
      organizations: orgs.length,
      trial: orgs.filter((o: any) => o.access_status === "trial").length,
      active: orgs.filter((o: any) => o.access_status === "active").length,
      blocked: orgs.filter((o: any) => o.access_status === "blocked").length,
      expiredTrial: orgs.filter(
        (o: any) =>
          o.access_status === "trial" &&
          o.trial_ends_at &&
          +new Date(o.trial_ends_at) < now
      ).length,
      newToday: users.filter(
        (u: any) => +new Date(u.created_at) > now - 86400000
      ).length,
      subscriptions: (subRes.data || []).length,
    };

    return NextResponse.json({
      profile: { id: user.id, email: user.email },
      stats,
      users,
      organizations: orgs.map((o: any) => ({
        ...o,
        owner_email: emailById.get(o.owner_id) || "—",
      })),
      subscriptions: subRes.data || [],
      suggestions: sugRes.data || [],
      auditLogs: logRes.data || [],
      serverTime: new Date().toISOString(),
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Erro interno" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await getAdmin();
    if (!ctx.ok) return ctx.response;
    const { user, admin } = ctx;
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "update_user") {
      const userId = String(body.user_id || "");
      if (!userId)
        return NextResponse.json({ error: "Usuário inválido" }, { status: 400 });
      const patch: any = {};
      if (body.full_name !== undefined)
        patch.full_name = String(body.full_name).trim().slice(0, 120) || null;
      if (body.phone !== undefined)
        patch.phone = String(body.phone).trim().slice(0, 30) || null;
      if (Object.keys(patch).length) {
        const { error } = await admin
          .from("profiles")
          .upsert({ id: userId, ...patch }, { onConflict: "id" });
        if (error) throw error;
      }
      const email = String(body.email || "").trim().toLowerCase();
      if (email) {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
          return NextResponse.json({ error: "E-mail inválido" }, { status: 400 });
        const { data: target } = await admin.auth.admin.getUserById(userId);
        if ((target?.user?.email || "").toLowerCase() !== email) {
          if (userId === user.id && email !== ADMIN_EMAIL)
            return NextResponse.json(
              { error: "Não troque o e-mail do admin por aqui." },
              { status: 400 }
            );
          const { error } = await admin.auth.admin.updateUserById(userId, {
            email,
            email_confirm: true,
          });
          if (error) throw error;
        }
      }
      if (body.organization_name !== undefined && body.organization_id) {
        const { error } = await admin
          .from("organizations")
          .update({
            name: String(body.organization_name).trim().slice(0, 120) || "Minha empresa",
          })
          .eq("id", body.organization_id);
        if (error) throw error;
      }
    } else if (action === "delete_user") {
      const userId = String(body.user_id || "");
      if (!userId || userId === user.id)
        return NextResponse.json(
          { error: "Não é possível excluir a própria conta admin." },
          { status: 400 }
        );
      const { data: target } = await admin.auth.admin.getUserById(userId);
      if ((target?.user?.email || "").toLowerCase() === ADMIN_EMAIL)
        return NextResponse.json(
          { error: "Não é possível excluir o admin." },
          { status: 400 }
        );
      // auth.users em cascata apaga profile/organização/dados do usuário.
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    } else if (action === "send_password_reset") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email)
        return NextResponse.json({ error: "E-mail inválido" }, { status: 400 });
      const origin =
        process.env.NEXT_PUBLIC_APP_URL || "https://cloudzapweb.site";
      const { error } = await admin.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/redefinir-senha`,
      });
      if (error) throw error;
    } else if (action === "renew_organization") {
      const orgId = String(body.organization_id || "");
      const days = Math.min(366, Math.max(1, Number(body.days) || 30));
      const plan = PLANS.includes(body.plan) ? body.plan : "mensal";
      if (!orgId)
        return NextResponse.json({ error: "Organização inválida" }, { status: 400 });
      const { data: org, error: orgErr } = await admin
        .from("organizations")
        .select("id,trial_ends_at")
        .eq("id", orgId)
        .maybeSingle();
      if (orgErr) throw orgErr;
      if (!org)
        return NextResponse.json({ error: "Organização não encontrada" }, { status: 404 });
      const base = Math.max(
        Date.now(),
        org.trial_ends_at ? +new Date(org.trial_ends_at) : 0
      );
      const endsAt = new Date(base + days * 86400000).toISOString();
      const isTrial = plan === "trial";
      const { error } = await admin
        .from("organizations")
        .update({
          access_status: isTrial ? "trial" : "active",
          trial_ends_at: endsAt,
          subscription_plan_code: plan,
          subscription_status: isTrial ? "trialing" : "active",
          activated_at: isTrial ? null : new Date().toISOString(),
        })
        .eq("id", orgId);
      if (error) throw error;
      const { data: sub } = await admin
        .from("billing_subscriptions")
        .select("id")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const subPatch = {
        plan_code: plan,
        status: isTrial ? "trialing" : "active",
        current_period_end: endsAt,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      };
      if (sub?.id) await admin.from("billing_subscriptions").update(subPatch).eq("id", sub.id);
      else
        await admin
          .from("billing_subscriptions")
          .insert({ organization_id: orgId, ...subPatch });
      body.ends_at = endsAt;
    } else if (action === "organization_status") {
      const status = String(body.status || "");
      if (!["trial", "active", "blocked"].includes(status))
        return NextResponse.json({ error: "Status inválido" }, { status: 400 });
      const { error } = await admin
        .from("organizations")
        .update({
          access_status: status,
          activated_at: status === "active" ? new Date().toISOString() : null,
        })
        .eq("id", body.organization_id);
      if (error) throw error;
    } else if (action === "subscription_status") {
      const status = String(body.status || "");
      const allowed = ["incomplete", "active", "trialing", "past_due", "canceled", "unpaid", "paused"];
      if (!allowed.includes(status))
        return NextResponse.json({ error: "Status inválido" }, { status: 400 });
      const { data: sub, error } = await admin
        .from("billing_subscriptions")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", body.subscription_id)
        .select("organization_id")
        .maybeSingle();
      if (error) throw error;
      if (sub?.organization_id)
        await admin
          .from("organizations")
          .update({
            subscription_status: status,
            access_status:
              status === "active" || status === "trialing" ? "active" : "blocked",
          })
          .eq("id", sub.organization_id);
    } else if (action === "suggestion_status") {
      const status = String(body.status || "");
      if (!["pending", "reviewing", "planned", "completed", "rejected"].includes(status))
        return NextResponse.json({ error: "Status inválido" }, { status: 400 });
      const { error } = await admin
        .from("suggestions")
        .update({
          status,
          admin_response: body.admin_response || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.suggestion_id);
      if (error) throw error;
    } else {
      return NextResponse.json({ error: "Ação não suportada" }, { status: 400 });
    }

    await audit(admin, user, action, body);
    return NextResponse.json({ ok: true, ends_at: body.ends_at || null });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Erro interno" },
      { status: 500 }
    );
  }
}
