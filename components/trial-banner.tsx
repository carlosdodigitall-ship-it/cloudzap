"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

/** Avisa quantos dias restam do teste grátis de 7 dias. Some para quem já pagou. */
export function TrialBanner() {
  const [daysLeft, setDaysLeft] = useState<number | null>(null);

  const [endsAt, setEndsAt] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const r = await fetch("/api/trial-status", { cache: "no-store" });
        if (!r.ok) return;
        const d = await r.json();
        if (cancelled || d.accessStatus !== "trial" || d.daysLeft === null) return;
        setDaysLeft(d.daysLeft); setEndsAt(d.trialEndsAt);
      } catch {}
    };
    load();
    const id = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  if (daysLeft === null) return null;
  const endLabel = endsAt ? `, termina em ${new Date(endsAt).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}` : "";

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm">
      <p className="flex items-center gap-2 font-semibold text-blue-100">
        <Sparkles size={16} className="shrink-0 text-blue-300" />
        {daysLeft > 0
          ? `Você está no teste grátis: ${daysLeft} ${daysLeft === 1 ? "dia restante" : "dias restantes"} (até 10 clientes${endLabel}). Ao fim do teste, o painel bloqueia até assinar um plano.`
          : "Seu teste grátis termina hoje. Assine um plano para não perder o acesso ao painel."}
      </p>
      <Link
        href="/assinatura"
        className="rounded-xl bg-blue-600 px-4 py-2 font-extrabold text-white hover:bg-blue-500"
      >
        Assinar agora
      </Link>
    </div>
  );
}
