import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Preços de assinatura do CloudZap na Stripe (criados no Dashboard da Stripe,
// IDs colados nas variáveis de ambiente da Vercel — nunca chave secreta no código).
const PLAN_PRICES: Record<string, string | undefined> = {
  mensal: process.env.STRIPE_PRICE_MENSAL, // R$ 24,90/mês, até 500 clientes
  premium: process.env.STRIPE_PRICE_PREMIUM, // R$ 35,00/mês, ilimitado
  anual: process.env.STRIPE_PRICE_ANUAL, // R$ 250,00/ano, ilimitado
};

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) || "http://localhost:3000";
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Stripe não está configurada no servidor. Configure STRIPE_SECRET_KEY na Vercel." }, { status: 503 });

  let planCode = "mensal";
  try {
    const body = await request.json();
    if (body?.plan_code) planCode = String(body.plan_code);
  } catch { /* corpo vazio = plano mensal */ }

  const priceId = PLAN_PRICES[planCode];
  if (!priceId) {
    return NextResponse.json(
      { error: `Preço do plano "${planCode}" ainda não configurado. Crie o preço na Stripe e configure a variável correspondente na Vercel (veja o README).` },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login no CloudZap antes de assinar um plano." }, { status: 401 });

  const { data: member, error: memberError } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (memberError || !member) return NextResponse.json({ error: "Organização não encontrada para esta conta." }, { status: 400 });

  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("line_items[0][price]", priceId);
  params.set("line_items[0][quantity]", "1");
  // Cartão de crédito (Visa, Mastercard, Elo etc. conforme a conta Stripe).
  params.set("payment_method_types[0]", "card");
  params.set("success_url", `${appUrl()}/obrigado?session_id={CHECKOUT_SESSION_ID}`);
  params.set("cancel_url", `${appUrl()}/assinatura?cancelled=1`);
  if (user.email) params.set("customer_email", user.email);
  params.set("billing_address_collection", "auto");
  params.set("allow_promotion_codes", "true");
  params.set("client_reference_id", member.organization_id);
  params.set("metadata[organization_id]", member.organization_id);
  params.set("metadata[plan_code]", planCode);
  params.set("subscription_data[metadata][organization_id]", member.organization_id);
  params.set("subscription_data[metadata][plan_code]", planCode);

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
    cache: "no-store",
  });

  const data = await response.json();
  if (!response.ok || !data.url) {
    console.error("Stripe Checkout error:", data);
    return NextResponse.json({ error: data?.error?.message || "Não foi possível criar o Checkout da Stripe." }, { status: response.status || 500 });
  }

  return NextResponse.json({ url: data.url, session_id: data.id });
}
