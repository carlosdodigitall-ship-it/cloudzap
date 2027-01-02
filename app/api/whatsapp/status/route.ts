import { NextResponse } from "next/server";
import { getInstanceRow, providerForRow, publicStatus, requireOrganization, syncRow } from "@/lib/whatsapp/server-session";
import { getWhatsAppProviderName, openWAConfigured } from "@/lib/whatsapp";
export const runtime="nodejs";
export async function GET(){
 try{
  const ctx=await requireOrganization();
  if("error" in ctx) return NextResponse.json({error:ctx.error},{status:ctx.status});
  const row=await getInstanceRow(ctx.admin,ctx.organizationId);
  const configured=getWhatsAppProviderName(row?.provider)!=="openwa"||openWAConfigured();
  if(!configured) return NextResponse.json({connected:false,status:"not_configured",configured:false,provider:"openwa",message:"Servidor OpenWA ainda não configurado pelo administrador do CloudZap."});
  if(!row) return NextResponse.json({connected:false,status:"disconnected",configured:true,provider:getWhatsAppProviderName(),phone:null});
  const remote=await providerForRow(row).getStatus(row.instance_id);
  const synced=await syncRow(ctx.admin,row,remote);
  return NextResponse.json(publicStatus(synced,remote,true));
 }catch(e:any){return NextResponse.json({connected:false,status:e?.code==="OPENWA_NOT_CONFIGURED"?"not_configured":"error",configured:false,error:e?.message||"Falha ao consultar WhatsApp."},{status:200});}
}
