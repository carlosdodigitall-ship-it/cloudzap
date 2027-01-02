import { NextResponse } from "next/server";
import { ensureInstanceRow, providerForRow, publicStatus, requireOrganization, syncRow } from "@/lib/whatsapp/server-session";
import { openWASessionName } from "@/lib/whatsapp";
export const runtime="nodejs"; export const maxDuration=60;
export async function POST(){
 try{
  const ctx=await requireOrganization();
  if("error" in ctx) return NextResponse.json({error:ctx.error},{status:ctx.status});
  let row=await ensureInstanceRow(ctx.admin,ctx.organizationId);
  const provider=providerForRow(row);
  const key=row.provider==="openwa" && !/^[0-9a-f-]{36}$/i.test(row.instance_id)?row.instance_id:row.provider==="openwa"?openWASessionName(ctx.organizationId):row.instance_id;
  const remote=await provider.getQr(key);
  row=await syncRow(ctx.admin,row,remote);
  return NextResponse.json({...publicStatus(row,remote),qr:remote?.connected?null:remote?.qr||null});
 }catch(e:any){return NextResponse.json({error:e?.message||"Não foi possível iniciar a conexão WhatsApp.",code:e?.code,status:e?.code==="OPENWA_NOT_CONFIGURED"?"not_configured":"error"},{status:e?.status||500});}
}
