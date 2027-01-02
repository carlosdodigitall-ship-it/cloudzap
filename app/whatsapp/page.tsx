"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { AlertCircle, CheckCircle2, Loader2, MessageCircle, RefreshCw, Send, ShieldAlert, Smartphone, Unplug, Wifi } from "lucide-react";

export default function WhatsAppPage() {
  const [loading,setLoading]=useState(false); const [testing,setTesting]=useState(false);
  const [connected,setConnected]=useState(false); const [waiting,setWaiting]=useState(false);
  const [status,setStatus]=useState("Carregando…"); const [phone,setPhone]=useState("");
  const [connectedPhone,setConnectedPhone]=useState<string|null>(null);
  const [qrImage,setQrImage]=useState(""); const [message,setMessage]=useState(""); const [error,setError]=useState("");
  const waitingRef=useRef(false);
  useEffect(()=>{waitingRef.current=waiting;},[waiting]);

  const apply=useCallback((d:any)=>{
    if(d.connected){setConnected(true);setWaiting(false);setStatus("Conectado");setConnectedPhone(d.phone||null);setQrImage("");setError("");}
    else{
      setConnected(false);
      setStatus(d.status==="not_configured"?"Servidor ainda não configurado":waitingRef.current||d.qr?"Aguardando leitura do QR Code":"Desconectado");
      if(d.phone)setConnectedPhone(d.phone);
      if(d.qr&&typeof d.qr==="string"&&d.qr.startsWith("data:image/"))setQrImage(d.qr);
      if(d.status==="not_configured")setError(d.message||d.error||"O administrador precisa configurar o servidor OpenWA.");
    }
  },[]);
  const loadStatus=useCallback(async()=>{
    try{const r=await fetch("/api/whatsapp/status",{cache:"no-store"});apply(await r.json().catch(()=>({})));}catch{}
  },[apply]);
  const loadQr=useCallback(async()=>{
    try{
      const r=await fetch("/api/whatsapp/qr",{cache:"no-store"});const d=await r.json().catch(()=>({}));
      apply(d);
      if(!d.connected&&!d.qr&&r.status!==202&&d.error)setError(d.error);
    }catch{setError("Erro de rede ao buscar o QR Code.");}
  },[apply]);
  async function connect(){
    setLoading(true);setWaiting(true);setMessage("");setError("");setStatus("Gerando QR Code real…");
    try{
      const r=await fetch("/api/whatsapp/connect",{method:"POST"});const d=await r.json().catch(()=>({}));
      apply(d);
      if(d.connected)setMessage("WhatsApp conectado com sucesso!");
      else if(d.qr)setMessage("QR Code gerado. Escaneie com o WhatsApp do seu celular.");
      else if(d.error)setError(d.error);
      else await loadQr();
    }catch{setError("Erro de conexão com o servidor.");}finally{setLoading(false);}
  }
  async function disconnect(){
    if(!confirm("Desconectar seu WhatsApp do CloudZap? Para voltar, será preciso escanear um novo QR Code."))return;
    setLoading(true);
    try{await fetch("/api/whatsapp/disconnect",{method:"POST"});setConnected(false);setWaiting(false);setStatus("Desconectado");setConnectedPhone(null);setQrImage("");setMessage("WhatsApp desconectado.");}
    finally{setLoading(false);}
  }
  async function test(){
    if(!phone)return;setTesting(true);setMessage("");setError("");
    try{
      const r=await fetch("/api/whatsapp/test",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok||d.error)setError(d.error||"Falha no envio de teste.");else setMessage(`Mensagem de teste enviada para ${phone}.`);
    }catch{setError("Erro ao enviar teste.");}finally{setTesting(false);}
  }
  // Initial status comes from the server; state updates happen after the fetch resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{void loadStatus();},[loadStatus]);
  useEffect(()=>{
    if(!waiting||connected)return;
    const t=setInterval(async()=>{await loadStatus();if(waitingRef.current)await loadQr();},4000);
    return()=>clearInterval(t);
  },[waiting,connected,loadStatus,loadQr]);

  return <DashboardShell title="WhatsApp">
   <div className="mx-auto max-w-5xl space-y-6">
    <div className="rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-emerald-600 p-7 text-white shadow-xl">
      <div className="flex items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10"><MessageCircle size={28}/></div>
      <div><h1 className="text-2xl font-black">Conecte seu WhatsApp</h1><p className="mt-1 text-sm text-emerald-100">Escaneie o QR Code e o CloudZap enviará suas cobranças pelo seu número para os clientes cadastrados.</p></div></div>
    </div>
    {message&&<div className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800"><CheckCircle2 size={20}/>{message}</div>}
    {error&&<div className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800"><AlertCircle size={20}/>{error}</div>}
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
        <p className="text-xs font-black uppercase tracking-widest text-slate-400">Status da sua conexão</p>
        <h2 className="mt-1 text-2xl font-black text-slate-950">{status}</h2>
        {connectedPhone&&<p className="mt-1 flex items-center gap-1 text-xs font-bold text-emerald-700"><Smartphone size={14}/>Número conectado: +{connectedPhone}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          {!connected&&<button onClick={connect} disabled={loading} className="rounded-xl bg-emerald-700 px-5 py-3 font-black text-white hover:bg-emerald-800 disabled:opacity-60">{loading?<Loader2 className="mr-2 inline animate-spin" size={18}/>:<Wifi className="mr-2 inline" size={18}/>}Conectar com QR Code</button>}
          {waiting&&!connected&&<button onClick={loadQr} disabled={loading} className="rounded-xl border border-slate-200 px-5 py-3 font-black text-slate-700"><RefreshCw className="mr-2 inline" size={17}/>Atualizar QR</button>}
          {connected&&<button onClick={disconnect} disabled={loading} className="rounded-xl border border-red-200 px-5 py-3 font-black text-red-600"><Unplug className="mr-2 inline" size={17}/>Desconectar</button>}
        </div>
        <ol className="mt-8 list-decimal space-y-2 rounded-2xl bg-slate-50 p-6 pl-10 text-sm text-slate-600">
          <li>Clique em <strong>Conectar com QR Code</strong>.</li><li>No celular, abra o WhatsApp.</li>
          <li>Toque em <strong>Aparelhos conectados → Conectar um aparelho</strong>.</li>
          <li>Aponte a câmera para o QR Code. O status muda sozinho para Conectado.</li>
        </ol>
        <div className="mt-4 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
          <ShieldAlert className="shrink-0" size={20}/><p><strong>Use com responsabilidade:</strong> esta conexão usa uma tecnologia não oficial do WhatsApp e existe risco de restrição do número. Prefira um número dedicado às cobranças, envie só para clientes que esperam suas mensagens e evite disparos em massa.</p>
        </div>
      </section>
      <aside className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
        <h2 className="font-black text-slate-900">QR Code</h2><p className="mt-1 text-xs text-slate-400">Gerado em tempo real pela sua sessão; ele expira e é renovado automaticamente.</p>
        <div className="my-6 grid min-h-[300px] place-items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-4">
          {connected?<div className="text-center"><CheckCircle2 className="mx-auto text-emerald-600" size={52}/><p className="mt-3 font-bold text-emerald-800">WhatsApp conectado!</p><p className="text-xs text-slate-500">Pronto para cobranças automáticas.</p></div>
          :qrImage?<div className="text-center"><img src={qrImage} alt="QR Code para conectar seu WhatsApp" className="mx-auto h-64 w-64 rounded-xl bg-white p-2 shadow-md"/><p className="mt-3 text-xs font-semibold text-slate-500">Escaneie com a câmera do WhatsApp</p></div>
          :<div className="text-center"><Smartphone className="mx-auto text-slate-300" size={44}/><p className="mt-3 text-xs text-slate-400">Clique em Conectar para gerar seu QR Code.</p></div>}
        </div>
      </aside>
    </div>
    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-2 font-black text-slate-900"><Send size={18}/>Teste de envio</h2>
      <p className="mt-1 text-xs text-slate-500">Envie para seu próprio número para confirmar que está funcionando.</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Ex: 75 99999-9999" className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-600"/>
        <button onClick={test} disabled={testing||!phone||!connected} className="rounded-xl bg-slate-950 px-6 py-3 font-black text-white disabled:opacity-50">{testing?"Enviando…":"Enviar teste"}</button>
      </div>
    </section>
   </div>
  </DashboardShell>;
}
