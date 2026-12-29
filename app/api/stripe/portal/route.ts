import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) || "http://localhost:3000";
}

// Portal do cliente da Stripe: trocar cartão, ver faturas e cancelar a assinatura.
export async function POST() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Stripe não está configurada no servidor. Configure STRIPE_SECRET_KEY na Vercel." }, { status: 503 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login no CloudZap antes de gerenciar a assinatura." }, { status: 401 });

  const { data: member } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!member) return NextResponse.json({ error: "Organização não encontrada para esta conta." }, { status: 400 });

  const { data: subscription } = await supabase
    .from("billing_subscriptions")
    .select("stripe_customer_id")
    .eq("organization_id", member.organization_id)
    .eq("provider", "stripe")
    .maybeSingle();
  if (!subscription?.stripe_customer_id) {
    return NextResponse.json({ error: "Nenhuma assinatura Stripe encontrada para esta conta ainda." }, { status: 404 });
  }

  const params = new URLSearchParams();
  params.set("customer", subscription.stripe_customer_id);
  params.set("return_url", `${appUrl()}/assinatura`);

  const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
    cache: "no-store",
  });

  const data = await response.json();
  if (!response.ok || !data.url) {
    console.error("Stripe Portal error:", data);
    return NextResponse.json({ error: data?.error?.message || "Não foi possível abrir o portal da Stripe. Ative o Customer Portal no Dashboard da Stripe." }, { status: response.status || 500 });
  }

  return NextResponse.json({ url: data.url });
}
