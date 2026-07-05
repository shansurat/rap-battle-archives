import { NextResponse } from "next/server";
import { generateBracketAction } from "@/app/admin/tournaments/actions";

export async function GET() {
  const result = await generateBracketAction("trn-49ytjx");
  return NextResponse.json(result);
}
