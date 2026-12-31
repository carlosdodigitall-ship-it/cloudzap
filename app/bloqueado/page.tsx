import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { Logo } from "@/components/logo";

export default function Bloqueado() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-3xl border bg-white p-8 text-center shadow-xl">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-amber-50 text-amber-600">
          <LockKeyhole size={30} />
        </div>
        <div className="mt-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="mt-6 text-2xl font-black text-slate-950">Seu teste grátis de 7 dias terminou</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          O acesso ao painel foi bloqueado automaticamente porque o período de teste acabou e ainda não há um
          plano pago ativo. Assine um plano para liberar o painel na hora — seus clientes e cobranças continuam
          salvos.
        </p>
        <Link href="/assinatura" className="mt-6 block rounded-xl bg-blue-600 py-3.5 font-bold text-white hover:bg-blue-700">
          Assinar um plano e liberar o painel
        </Link>
        <Link href="/" className="mt-3 block text-sm font-bold text-blue-600">
          Voltar para a página de vendas
        </Link>
        <Link href="/login" className="mt-2 block text-sm font-bold text-slate-500">
          Entrar com outra conta
        </Link>
      </div>
    </main>
  );
}
