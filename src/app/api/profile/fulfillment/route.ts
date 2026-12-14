import { NextRequest, NextResponse } from "next/server";
import { updateFulfillmentSettings } from "@/lib/db";
import { FulfillmentMode } from "@/lib/types";

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      fulfillmentMode?: FulfillmentMode;
      selectedDeliveryAddressId?: string | null;
    };
    const profile = updateFulfillmentSettings({
      fulfillmentMode: body.fulfillmentMode ?? "pickup",
      selectedDeliveryAddressId: body.selectedDeliveryAddressId,
    });
    return NextResponse.json({ profile });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Nie udało się zmienić trybu realizacji.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
