import { NextRequest, NextResponse } from "next/server";
import { toggleCouponActivation } from "@/lib/db";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = toggleCouponActivation(id);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Błąd aktualizacji kuponu.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
