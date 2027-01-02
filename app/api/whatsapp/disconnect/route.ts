import { NextResponse } from "next/server";
import { getInstanceRow, providerForRow, requireOrganization } from "@/lib/whatsapp/server-session";
export const runtime="nodejs"; export const maxDuration=60;
export async function POST(){
 try{
  const ctx=await requireOrganization();
  if("error" in ctx) return NextResponse.json({error:ctx.error},{status:ctx.status});
  const row=await getInstanceRow(ctx.admin,ctx.organizationId);
  if(row){
    await providerForRow(row).deleteInstance(row.instance_id).catch(()=>null);
    await ctx.admin.from("whatsapp_instances").update({status:"disconnected",qr_code:null,phone:null,updated_at:new Date().toISOString()}).eq("id",row.id);
  }
  return NextResponse.json({ok:true,connected:false,status:"disconnected"});
 }catch(e:any){return NextResponse.json({error:e?.message||"Falha ao desconectar."},{status:e?.status||500});}
}
