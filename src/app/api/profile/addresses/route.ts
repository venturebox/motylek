import { NextRequest, NextResponse } from "next/server";
import { createDeliveryAddress, deleteDeliveryAddress } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      label?: string;
      street?: string;
      postalCode?: string;
      city?: string;
      notes?: string;
    };
    const result = createDeliveryAddress({
      label: body.label ?? "Dom",
      street: body.street ?? "",
      postalCode: body.postalCode ?? "05-334",
      city: body.city ?? "",
      notes: body.notes ?? "",
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Nie udało się zapisać adresu dostawy.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json()) as { addressId?: string };
    if (!body.addressId) {
      return NextResponse.json({ error: "Brak identyfikatora adresu." }, { status: 400 });
    }
    const result = deleteDeliveryAddress(body.addressId);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Nie udało się usunąć adresu dostawy.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
