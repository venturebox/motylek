"use client";

import React from "react";
import { Clock, Minus, Package, Plus } from "lucide-react";
import { Product } from "@/lib/types";
import { formatPln } from "./ProductCard";
import { ProductVisual } from "./ProductVisual";

interface RescueFoodSectionProps {
  products: Product[];
  qtyByProduct: Map<string, number>;
  onOpenDetail: (product: Product) => void;
  onAdd: (product: Product) => void;
  onChangeQty: (product: Product, delta: number) => void;
}

function formatRemainingPacks(count: number): string {
  if (count <= 0) return "wyprzedane";
  if (count === 1) return "ostatnia 1 paczka";
  if (count >= 2 && count <= 4) return `zostały ${count} paczki`;
  return `zostało ${count} paczek`;
}

/**
 * Too-Good-To-Go inspired "Paczki-niespodzianki" module on the Start tab
 * displaying sealed mystery food rescue packs in a clean hairline-divided list.
 */
export function RescueFoodSection({
  products,
  qtyByProduct,
  onOpenDetail,
  onAdd,
  onChangeQty,
}: RescueFoodSectionProps) {
  if (products.length === 0) return null;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Package className="w-4 h-4 text-[#E32629] shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">Paczki-niespodzianki</h2>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Spakowane zestawy z krótkim terminem · zawartość niespodzianka
          </p>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#FFF5F5] text-[#E32629] text-[11px] font-bold tabular-nums shrink-0">
          do -61%
        </span>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
        {products.map((product) => {
          const qty = qtyByProduct.get(product.id) ?? 0;
          const stock = Math.max(0, product.rescueStock ?? 0);
          const soldOut = stock === 0;
          const atLimit = qty >= stock;
          const savingsPct = Math.round(
            ((product.regularPrice - product.promoPrice) / product.regularPrice) * 100
          );

          return (
            <div
              key={product.id}
              className={`px-3.5 py-3 flex items-center gap-3 ${
                soldOut ? "opacity-60" : ""
              }`}
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(product)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenDetail(product);
                  }
                }}
                className="flex-1 min-w-0 flex items-center gap-3 cursor-pointer"
              >
                <div className="w-14 h-14 rounded-xl bg-[#F5F6F8] overflow-hidden shrink-0">
                  <ProductVisual visualKey={product.visualKey} className="w-full h-full" />
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-[13px] font-semibold text-slate-900 leading-snug line-clamp-2">
                    {product.name}
                  </h3>

                  <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 tabular-nums leading-snug">
                    <Clock className="w-3 h-3 text-[#E32629] shrink-0" />
                    <span>
                      {product.expiryLabel ?? "Dziś"} · {formatRemainingPacks(stock)}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-1 tabular-nums">
                    <span className="text-[13.5px] font-bold text-slate-900 whitespace-nowrap">
                      {formatPln(product.promoPrice)}
                    </span>
                    <span className="text-[11px] text-slate-400 line-through whitespace-nowrap">
                      {formatPln(product.regularPrice)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#FFF5F5] text-[#E32629] text-[10px] font-bold leading-none whitespace-nowrap">
                      -{savingsPct}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="shrink-0">
                {soldOut ? (
                  <span className="h-8 px-2.5 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium inline-flex items-center whitespace-nowrap">
                    Brak
                  </span>
                ) : qty === 0 ? (
                  <button
                    type="button"
                    onClick={() => onAdd(product)}
                    aria-label={`Dodaj ${product.name} do koszyka`}
                    className="h-8 px-2.5 rounded-lg bg-[#E32629] hover:bg-[#c41c1f] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Rezerwuj
                  </button>
                ) : (
                  <div className="h-8 flex items-center gap-1 rounded-lg bg-[#1B3B8C] text-white px-1">
                    <button
                      type="button"
                      onClick={() => onChangeQty(product, -product.step)}
                      aria-label={`Zmniejsz ilość: ${product.name}`}
                      className="w-6 h-6 rounded hover:bg-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5 stroke-[2.4]" />
                    </button>
                    <span className="min-w-[18px] text-center text-xs font-bold tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      disabled={atLimit}
                      onClick={() => onChangeQty(product, product.step)}
                      aria-label={`Zwiększ ilość: ${product.name}`}
                      className="w-6 h-6 rounded bg-[#E32629] hover:bg-[#c41c1f] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
