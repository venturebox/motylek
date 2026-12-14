import { NextRequest, NextResponse } from "next/server";
import { updateSelectedStore } from "@/lib/db";

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as { storeId?: string };
    if (!body.storeId) {
      return NextResponse.json({ error: "Brak ID sklepu." }, { status: 400 });
    }
    const profile = updateSelectedStore(body.storeId);
    return NextResponse.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Nie udało się zapisać sklepu.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
