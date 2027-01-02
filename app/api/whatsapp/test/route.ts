import { NextResponse } from "next/server";
import { getInstanceRow, providerForRow, requireOrganization, syncRow } from "@/lib/whatsapp/server-session";
export const runtime="nodejs"; export const maxDuration=60;
export async function POST(req:Request){
 try{
  const body=await req.json().catch(()=>({})); const phone=String(body.phone||"").trim();
  if(!phone) return NextResponse.json({error:"Informe o número de teste com DDD."},{status:400});
  const ctx=await requireOrganization();
  if("error" in ctx) return NextResponse.json({error:ctx.error},{status:ctx.status});
  const row=await getInstanceRow(ctx.admin,ctx.organizationId);
  if(!row) return NextResponse.json({error:"Conecte o WhatsApp primeiro."},{status:409});
  const provider=providerForRow(row);
  const remote=await provider.getStatus(row.instance_id); await syncRow(ctx.admin,row,remote);
  if(!remote?.connected) return NextResponse.json({error:"WhatsApp não conectado."},{status:409});
  const result=await provider.sendMessage({to:phone,message:"✅ *CloudZap*\n\nTeste realizado com sucesso pelo seu WhatsApp conectado. Pronto para enviar cobranças aos seus clientes."},row.instance_id);
  return NextResponse.json({ok:true,...result});
 }catch(e:any){return NextResponse.json({error:e?.message||"Falha no envio de teste.",code:e?.code},{status:e?.status||500});}
}
