"use client";

import React from "react";
import { Heart, Minus, Plus, ShoppingBag } from "lucide-react";
import { Product } from "@/lib/types";
import { ProductVisual } from "./ProductVisual";

export function formatPln(amount: number): string {
  return amount.toFixed(2).replace(".", ",") + " zł";
}

export function formatQty(qty: number, unitType: Product["unitType"]): string {
  if (unitType === "kg") {
    return `${qty.toFixed(2).replace(".", ",")} kg`;
  }
  return `${qty} szt.`;
}

interface ProductCardProps {
  product: Product;
  quantity: number;
  isFavorite?: boolean;
  onToggleFavorite?: (productId: string) => void;
  onOpenDetail?: (product: Product) => void;
  onAdd: (product: Product) => void;
  onChangeQty: (product: Product, delta: number) => void;
  compact?: boolean;
}

export function ProductCard({
  product,
  quantity,
  isFavorite = false,
  onToggleFavorite,
  onOpenDetail,
  onAdd,
  onChangeQty,
  compact = false,
}: ProductCardProps) {
  const priceStr = product.promoPrice.toFixed(2).replace(".", ",");
  const regularStr = product.regularPrice.toFixed(2).replace(".", ",");
  const hasDiscount = product.isLeaflet && product.promoPrice < product.regularPrice;
  const savingsPct = hasDiscount
    ? Math.round(((product.regularPrice - product.promoPrice) / product.regularPrice) * 100)
    : 0;

  return (
    <article
      className={`relative flex flex-col justify-between rounded-2xl bg-white border border-slate-200/80 overflow-hidden transition-colors ${
        compact ? "p-2.5 min-w-[162px] w-[162px]" : "p-2"
      }`}
    >
      {/* Product Photo (with overlay badges + favorite) & Title */}
      <div
        role={onOpenDetail ? "button" : undefined}
        tabIndex={onOpenDetail ? 0 : undefined}
        onClick={() => onOpenDetail?.(product)}
        onKeyDown={(e) => {
          if (onOpenDetail && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onOpenDetail(product);
          }
        }}
        className={onOpenDetail ? "cursor-pointer" : ""}
      >
        <div className="relative rounded-xl bg-[#F5F6F8] overflow-hidden aspect-[4/3]">
          <ProductVisual visualKey={product.visualKey} className="w-full h-full" />

          {(hasDiscount || product.isAgeRestricted) && (
            <div className="absolute top-1.5 left-1.5 flex items-center gap-1 z-10">
              {hasDiscount && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#E32629] text-white text-[10px] font-bold tabular-nums shadow-2xs">
                  -{savingsPct}%
                </span>
              )}
              {product.isAgeRestricted && (
                <span
                  title="Nie sprzedajemy alkoholu nieletnim"
                  className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-white/95 border border-slate-300 text-[10px] font-bold text-slate-800 shadow-2xs"
                >
                  18+
                </span>
              )}
            </div>
          )}

          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(product.id);
              }}
              aria-label={isFavorite ? "Usuń z ulubionych" : "Dodaj do ulubionych"}
              className="absolute top-1.5 right-1.5 z-10 w-7 h-7 rounded-full bg-white/90 hover:bg-white border border-slate-200/70 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 transition-colors ${
                  isFavorite ? "fill-[#E32629] text-[#E32629]" : "text-slate-500"
                }`}
              />
            </button>
          )}
        </div>

        <div className="mt-2 px-0.5">
          <h3 className="text-[13px] font-semibold text-slate-900 leading-tight line-clamp-2">
            {product.name}
          </h3>
          <p className="text-[10.5px] font-medium text-slate-500 truncate mt-0.5">
            {product.brand} ·{" "}
            {product.unitType === "kg"
              ? `porcja ${String(product.step).replace(".", ",")} kg`
              : "1 szt."}
          </p>
        </div>
      </div>

      {/* Price & Action */}
      <div className="mt-2 px-0.5 space-y-1.5">
        <div className="flex items-baseline justify-between gap-1 leading-none tabular-nums">
          <div className="flex items-baseline gap-0.5 min-w-0">
            <span className="text-[15px] font-bold text-slate-900">{priceStr}</span>
            <span className="text-[10px] font-semibold text-slate-600">
              zł/{product.unitType}
            </span>
          </div>
          {hasDiscount && (
            <span className="text-[10px] text-slate-400 line-through shrink-0">
              {regularStr} zł
            </span>
          )}
        </div>

        {quantity === 0 ? (
          <button
            type="button"
            onClick={() => onAdd(product)}
            aria-label={`Dodaj ${product.name} do koszyka`}
            className="w-full h-8 rounded-full bg-[#E32629] hover:bg-[#c41c1f] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-[0.99] cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 stroke-[2.2]" />
            Dodaj
          </button>
        ) : (
          <div className="w-full h-8 flex items-center justify-between rounded-full bg-[#1B3B8C] text-white p-0.5">
            <button
              type="button"
              onClick={() => onChangeQty(product, -product.step)}
              aria-label={`Zmniejsz ilość: ${product.name}`}
              className="w-7 h-7 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.4]" />
            </button>
            <span className="text-[11px] font-bold tabular-nums">
              {formatQty(quantity, product.unitType)}
            </span>
            <button
              type="button"
              onClick={() => onChangeQty(product, product.step)}
              aria-label={`Zwiększ ilość: ${product.name}`}
              className="w-7 h-7 rounded-full bg-[#E32629] hover:bg-[#c41c1f] flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
