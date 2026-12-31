"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Avisa quantos dias restam do teste grátis de 7 dias. Some para quem já pagou. */
export function TrialBanner() {
  const [daysLeft, setDaysLeft] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        const { data: member } = await supabase
          .from("organization_members")
          .select("organizations(access_status,trial_ends_at)")
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();
        const org = Array.isArray(member?.organizations)
          ? member?.organizations[0]
          : member?.organizations;
        if (cancelled || !org || org.access_status !== "trial" || !org.trial_ends_at) return;
        const ms = new Date(org.trial_ends_at).getTime() - Date.now();
        setDaysLeft(Math.max(0, Math.ceil(ms / 86_400_000)));
      } catch {
        // Banner é só aviso: sem dados, não mostra nada.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (daysLeft === null) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm">
      <p className="flex items-center gap-2 font-semibold text-blue-100">
        <Sparkles size={16} className="shrink-0 text-blue-300" />
        {daysLeft > 0
          ? `Você está no teste grátis: ${daysLeft} ${daysLeft === 1 ? "dia restante" : "dias restantes"} (até 10 clientes). Ao fim do teste, o painel bloqueia até assinar um plano.`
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
