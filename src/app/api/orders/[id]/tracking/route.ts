import { NextRequest, NextResponse } from "next/server";
import { getDeliveryTracking } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await getDeliveryTracking(id);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Nie udało się pobrać pozycji kuriera.";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
