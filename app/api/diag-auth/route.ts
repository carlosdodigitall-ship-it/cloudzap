import { NextResponse } from "next/server";
// Rota de diagnostico temporaria desativada apos confirmar a correcao.
export async function GET() {
  return NextResponse.json({ error: "not found" }, { status: 404 });
}
