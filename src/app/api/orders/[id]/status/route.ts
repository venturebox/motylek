import { NextRequest, NextResponse } from "next/server";
import { advanceOrderStatus } from "@/lib/db";
import { OrderStatus } from "@/lib/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    let explicitStatus: OrderStatus | undefined;
    try {
      const body = (await req.json()) as { status?: OrderStatus };
      explicitStatus = body.status;
    } catch {
      explicitStatus = undefined;
    }
    const order = advanceOrderStatus(id, explicitStatus);
    return NextResponse.json({ order });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Błąd aktualizacji statusu.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
