import { NextResponse } from "next/server";
import { getInstanceRow, providerForRow, requireOrganization, syncRow } from "@/lib/whatsapp/server-session";
export const runtime="nodejs"; export const maxDuration=60;
const hits=new Map<string,number[]>();
export async function POST(req:Request){
 try{
  const ctx=await requireOrganization();
  if("error" in ctx) return NextResponse.json({error:ctx.error},{status:ctx.status});
  const now=Date.now(); const recent=(hits.get(ctx.organizationId)||[]).filter(t=>now-t<60000);
  if(recent.length>=20) return NextResponse.json({error:"Limite de envios por minuto atingido. Aguarde."},{status:429});
  recent.push(now); hits.set(ctx.organizationId,recent);
  const body=await req.json().catch(()=>({}));
  const to=String(body.to||body.phone||"").trim(); const message=String(body.message||"").trim();
  if(!to||!message) return NextResponse.json({error:"Informe número e mensagem."},{status:400});
  if(message.length>4096) return NextResponse.json({error:"Mensagem longa demais."},{status:400});
  const row=await getInstanceRow(ctx.admin,ctx.organizationId);
  if(!row) return NextResponse.json({error:"Conecte seu WhatsApp pelo QR Code primeiro."},{status:409});
  const provider=providerForRow(row);
  const remote=await provider.getStatus(row.instance_id);
  await syncRow(ctx.admin,row,remote);
  if(!remote?.connected) return NextResponse.json({error:"Seu WhatsApp não está conectado. Escaneie o QR Code."},{status:409});
  const result=await provider.sendMessage({to,message},row.instance_id);
  return NextResponse.json({ok:true,...result});
 }catch(e:any){return NextResponse.json({error:e?.message||"Falha no envio WhatsApp.",code:e?.code},{status:e?.status||500});}
}
