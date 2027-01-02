import { NextResponse } from "next/server";
import { ensureInstanceRow, providerForRow, publicStatus, requireOrganization, syncRow } from "@/lib/whatsapp/server-session";
import { openWASessionName } from "@/lib/whatsapp";
export const runtime="nodejs"; export const maxDuration=60;
export async function GET(){
 try{
  const ctx=await requireOrganization();
  if("error" in ctx) return NextResponse.json({error:ctx.error},{status:ctx.status});
  let row=await ensureInstanceRow(ctx.admin,ctx.organizationId);
  const provider=providerForRow(row);
  const key=row.provider==="openwa"?openWASessionName(ctx.organizationId):row.instance_id;
  const remote=await provider.getQr(key);
  row=await syncRow(ctx.admin,row,remote);
  if(!remote?.connected && !remote?.qr) return NextResponse.json({...publicStatus(row,remote),qr:null,error:"Gerando QR Code real no OpenWA… aguarde alguns segundos."},{status:202});
  return NextResponse.json({...publicStatus(row,remote),qr:remote?.connected?null:remote.qr});
 }catch(e:any){return NextResponse.json({error:e?.message||"Falha ao obter QR Code.",code:e?.code,status:e?.code==="OPENWA_NOT_CONFIGURED"?"not_configured":"error"},{status:e?.status||500});}
}
