import { NextResponse } from "next/server";
import { getBootstrapData } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = getBootstrapData();
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Błąd ładowania danych";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
