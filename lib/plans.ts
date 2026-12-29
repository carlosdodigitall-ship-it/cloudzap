// Planos comerciais do CloudZap (definidos por neto em 2026-12-29).
export type PlanCode = "trial" | "mensal" | "premium" | "anual";

export interface CloudZapPlan {
  code: PlanCode;
  name: string;
  priceLabel: string;
  period: string;
  description: string;
  badge?: string;
  featured?: boolean;
  customerLimit: number | null; // null = ilimitado
  items: string[];
  cta: string;
  href: string;
}

export const PLANS: CloudZapPlan[] = [
  {
    code: "trial",
    name: "Teste Grátis",
    priceLabel: "Grátis",
    period: "7 dias",
    description: "Conheça o CloudZap antes de escolher seu plano.",
    badge: "Comece grátis",
    customerLimit: 10,
    items: ["7 dias de acesso grátis", "Até 10 clientes", "Cobranças e recorrências", "Régua de lembretes no WhatsApp", "Sem cartão para testar"],
    cta: "Começar teste grátis",
    href: "/cadastro",
  },
  {
    code: "mensal",
    name: "Mensal",
    priceLabel: "R$ 24,90",
    period: "/mês",
    description: "Para quem está organizando a carteira e cobrando todo mês.",
    customerLimit: 500,
    items: ["Até 500 clientes", "Cobranças e recorrências", "Régua de lembretes no WhatsApp", "Financeiro e relatórios", "Pagamento no cartão (Stripe)"],
    cta: "Assinar o Mensal",
    href: "/assinatura?plano=mensal",
  },
  {
    code: "premium",
    name: "Premium",
    priceLabel: "R$ 35,00",
    period: "/mês",
    description: "Para operações que não querem limite de clientes.",
    badge: "Mais escolhido",
    featured: true,
    customerLimit: null,
    items: ["Clientes ilimitados", "Cobranças e recorrências", "Régua de lembretes no WhatsApp", "Financeiro, relatórios e inadimplência", "Pagamento no cartão (Stripe)"],
    cta: "Assinar o Premium",
    href: "/assinatura?plano=premium",
  },
  {
    code: "anual",
    name: "Anual",
    priceLabel: "R$ 250,00",
    period: "/ano",
    description: "Um ano inteiro de CloudZap, ilimitado, pagando menos por mês.",
    badge: "Melhor custo",
    customerLimit: null,
    items: ["Clientes ilimitados", "12 meses de acesso", "Cobranças e recorrências", "Régua de lembretes no WhatsApp", "Financeiro, relatórios e inadimplência"],
    cta: "Assinar o Anual",
    href: "/assinatura?plano=anual",
  },
];

export const PLAN_LIMITS: Record<string, number | null> = {
  trial: 10,
  mensal: 500,
  premium: null,
  anual: null,
  // códigos antigos (compatibilidade)
  mensal_20: 500,
  essencial: 500,
  profissional: null,
  master: null,
};

export function customerLimitForPlan(planCode?: string | null): number | null {
  if (!planCode) return PLAN_LIMITS.trial;
  return planCode in PLAN_LIMITS ? PLAN_LIMITS[planCode] : PLAN_LIMITS.trial;
}
