"use client";
import {useEffect,useState} from "react";
import {DashboardShell} from "@/components/dashboard-shell";
import {createClient} from "@/lib/supabase/client";
import {Loader2,TrendingUp,Wallet,AlertTriangle,Scale} from "lucide-react";
type Charge={id:string;amount:number;due_date:string;status:string;description:string};
export default function Financeiro(){
 const [loading,setLoading]=useState(true);
 const [rows,setRows]=useState<Charge[]>([]);
 useEffect(()=>{(async()=>{
  const supabase=createClient();
  try{
   const {data:{user}}=await supabase.auth.getUser();
   if(!user)return;
   const {data:member}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
   if(!member?.organization_id)return;
   const {data}=await supabase.from("charges").select("id,amount,due_date,status,description").eq("organization_id",member.organization_id).order("due_date",{ascending:false}).limit(500);
   setRows((data||[]) as Charge[]);
  }finally{setLoading(false)}
 })()},[]);
 const money=(v:number)=>v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
 const today=new Date().toISOString().slice(0,10);
 const entradas=rows.filter(x=>x.status==="paid").reduce((a,x)=>a+Number(x.amount||0),0);
 const aReceber=rows.filter(x=>x.status==="pending"||x.status==="open").reduce((a,x)=>a+Number(x.amount||0),0);
 const vencido=rows.filter(x=>x.status==="overdue"||((x.status==="pending"||x.status==="open")&&x.due_date<today)).reduce((a,x)=>a+Number(x.amount||0),0);
 const cards=[
  ["Entradas (recebido)",money(entradas),TrendingUp],
  ["A receber",money(aReceber),Wallet],
  ["Vencido",money(vencido),AlertTriangle],
  ["Saldo previsto",money(entradas+aReceber-vencido),Scale],
 ] as const;
 return <DashboardShell title="Financeiro">
  <div className="mb-6 rounded-2xl bg-gradient-to-r from-blue-700 to-blue-500 p-5 text-white shadow-lg shadow-blue-700/20">
   <p className="text-xs font-extrabold uppercase tracking-widest text-blue-100">CloudZap · Gestor de cobrança</p>
   <h2 className="mt-1 text-xl font-black">Fluxo financeiro da sua carteira</h2>
   <p className="text-sm text-blue-100">Entradas, a receber e vencidos calculados das suas cobranças reais.</p>
  </div>
  {loading?<div className="flex justify-center py-24"><Loader2 className="animate-spin text-blue-700" size={30}/></div>:<>
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
   {cards.map(([label,value,Icon])=><div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-slate-500">{label}</p><span className="rounded-xl bg-blue-50 p-2 text-blue-700"><Icon size={18}/></span></div><p className="mt-2 text-2xl font-black text-slate-950">{value}</p></div>)}
  </div>
  <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
   <h3 className="font-extrabold text-slate-950">Movimentações recentes</h3>
   <div className="mt-4 space-y-3">
    {rows.length===0?<p className="py-8 text-center text-sm font-bold text-slate-500">Nenhuma cobrança ainda. Cadastre clientes e cobranças para ver o fluxo aqui.</p>:rows.slice(0,15).map(x=><div key={x.id} className="flex items-center justify-between border-b border-slate-100 pb-3 text-sm last:border-0"><div><p className="font-bold text-slate-700">{x.description||"Cobrança"}</p><p className="text-xs text-slate-400">venc. {x.due_date?new Date(x.due_date+"T00:00:00").toLocaleDateString("pt-BR"):"-"}</p></div><div className="text-right"><p className="font-black">{money(Number(x.amount||0))}</p><span className="text-xs font-bold text-slate-500">{x.status==="paid"?"Pago":x.due_date<today?"Vencida":"Em aberto"}</span></div></div>)}
   </div>
  </div></>}
 </DashboardShell>
}
