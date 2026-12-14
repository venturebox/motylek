import { NextRequest, NextResponse } from "next/server";
import { createOrder, CreateOrderInput, listOrders } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const orders = listOrders();
    return NextResponse.json({ orders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Błąd pobierania zamówień.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CreateOrderInput;
    const result = createOrder(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Nie udało się utworzyć zamówienia.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
