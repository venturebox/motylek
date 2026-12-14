import { NextRequest, NextResponse } from "next/server";
import { toggleFavoriteProduct } from "@/lib/db";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await context.params;
    const favoriteProductIds = toggleFavoriteProduct(productId);
    return NextResponse.json({ favoriteProductIds });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Błąd aktualizacji ulubionych.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
