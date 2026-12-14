import { NextRequest, NextResponse } from "next/server";
import { updateSubscription } from "@/lib/db";
import type { SubscriptionFrequency, SubscriptionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      status?: SubscriptionStatus;
      frequency?: Exclude<SubscriptionFrequency, "once">;
      preferredWeekday?: string;
    };
    const subscriptions = updateSubscription(id, body);
    return NextResponse.json({ subscriptions });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Nie udało się zaktualizować subskrypcji.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
