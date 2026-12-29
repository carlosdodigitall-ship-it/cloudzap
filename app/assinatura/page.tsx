"use client";

import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PLANS } from "@/lib/plans";

function AssinaturaContent() {
  const searchParams = useSearchParams();
  const preselected = searchParams.get("plano");
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function checkout(planCode: string) {
    setLoadingPlan(planCode);
    setError("");
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_code: planCode }),
      });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Não foi possível iniciar o Checkout.");
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao iniciar o Checkout.");
      setLoadingPlan(null);
    }
  }

  async function portal() {
    setLoadingPlan("portal");
    setError("");
    try {
      const response = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Não foi possível abrir o portal de assinatura.");
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao abrir o portal.");
      setLoadingPlan(null);
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#bfdbfe,_transparent_36%),linear-gradient(180deg,#eff6ff_0%,#ffffff_55%,#f0f9ff_100%)] px-5 py-12">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-extrabold uppercase tracking-widest text-blue-700">CloudZap</p>
          <h1 className="mt-3 text-4xl font-black text-slate-950 sm:text-5xl">Escolha seu plano</h1>
          <p className="mx-auto mt-4 max-w-2xl text-slate-600">
            Teste grátis por 7 dias (até 10 clientes). Depois, assine no cartão pela página segura da Stripe — Visa, Mastercard e outras bandeiras.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => {
            const highlighted = plan.featured || preselected === plan.code;
            return (
              <article key={plan.code} className={highlighted ? "relative flex flex-col rounded-3xl border-2 border-blue-600 bg-white p-7 shadow-2xl shadow-blue-100" : "relative flex flex-col rounded-3xl border border-slate-200 bg-white p-7 shadow-sm"}>
                {plan.badge && (
                  <div className="absolute -top-3 left-5 rounded-full bg-blue-600 px-3 py-1 text-xs font-black text-white">{plan.badge}</div>
                )}
                <h2 className="mt-2 text-2xl font-black">{plan.name}</h2>
                <p className="mt-2 min-h-[48px] text-sm text-slate-500">{plan.description}</p>
                <p className="mt-4 text-4xl font-black text-slate-950">
                  {plan.priceLabel}
                  <span className="ml-1 text-sm font-semibold text-slate-500">{plan.period}</span>
                </p>

                {plan.code === "trial" ? (
                  <Link href="/cadastro" className="mt-6 flex w-full items-center justify-center rounded-xl border border-blue-200 px-4 py-3 font-extrabold text-blue-800 hover:bg-blue-50">
                    {plan.cta}
                  </Link>
                ) : (
                  <button onClick={() => checkout(plan.code)} disabled={loadingPlan !== null} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-800 via-blue-600 to-sky-500 px-4 py-3 font-extrabold text-white hover:from-blue-900 hover:via-blue-700 hover:to-sky-600 disabled:opacity-60">
                    {loadingPlan === plan.code ? <Loader2 size={18} className="animate-spin" /> : null}
                    {loadingPlan === plan.code ? "Abrindo Checkout..." : plan.cta}
                  </button>
                )}

                <ul className="mt-7 space-y-3">
                  {plan.items.map((feature) => (
                    <li key={feature} className="flex gap-2 text-sm text-slate-600"><Check size={17} className="mt-0.5 shrink-0 text-blue-500" />{feature}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        {error && <div className="mx-auto mt-6 max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-4 text-center text-sm font-semibold text-red-700">{error}</div>}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-center">
          <button onClick={portal} disabled={loadingPlan !== null} className="inline-flex rounded-xl border border-slate-300 bg-white px-6 py-3 font-extrabold text-slate-800 hover:bg-slate-50 disabled:opacity-60">
            Gerenciar minha assinatura
          </button>
          <Link href="/dashboard" className="inline-flex rounded-xl bg-slate-950 px-6 py-3 font-extrabold text-white hover:bg-slate-800">Voltar ao dashboard</Link>
        </div>
      </div>
    </main>
  );
}

export default function AssinaturaPage() {
  return (
    <Suspense>
      <AssinaturaContent />
    </Suspense>
  );
}
