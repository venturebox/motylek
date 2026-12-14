"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
} from "lucide-react";
import { Product } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { formatPln, formatQty } from "./ProductCard";
import { ProductVisual } from "./ProductVisual";

interface ProductDetailModalProps {
  product: Product | null;
  relatedProducts: Product[];
  cartQuantity: number;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onSetCartQty: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onClose: () => void;
}

export function ProductDetailModal({
  product: productProp,
  relatedProducts,
  cartQuantity,
  isFavorite,
  onToggleFavorite,
  onSelectProduct,
  onSetCartQty,
  onBuyNow,
  onClose,
}: ProductDetailModalProps) {
  const [draftQty, setDraftQty] = useState<number>(1);
  const [cachedProduct, setCachedProduct] = useState<Product | null>(productProp);

  useEffect(() => {
    if (productProp) {
      setCachedProduct(productProp);
      setDraftQty(cartQuantity > 0 ? cartQuantity : productProp.minQty);
    }
  }, [productProp, cartQuantity]);

  const product = productProp ?? cachedProduct;

  const hasDiscount = product
    ? (product.isLeaflet || product.isRescueItem) && product.promoPrice < product.regularPrice
    : false;
  const maxRescueQty =
    product?.isRescueItem ? Math.max(0, product.rescueStock ?? 0) : null;
  const isRescueSoldOut = maxRescueQty === 0;
  const savingsPct =
    product && hasDiscount
      ? Math.round(((product.regularPrice - product.promoPrice) / product.regularPrice) * 100)
      : 0;
  const lineTotal = product ? Math.round(product.promoPrice * draftQty * 100) / 100 : 0;

  const adjustDraft = (delta: number) => {
    if (!product) return;
    setDraftQty((prev) => {
      const next = Math.round((prev + delta) * 100) / 100;
      const bounded = maxRescueQty !== null ? Math.min(maxRescueQty, next) : next;
      return Math.max(product.minQty, bounded);
    });
  };

  return (
    <BottomSheet
      isOpen={Boolean(productProp)}
      onClose={onClose}
      ariaLabel={product ? product.name : "Szczegóły produktu"}
      panelClassName="h-[96%] rounded-t-[28px] bg-white border-t border-slate-200 shadow-[0_-12px_36px_rgba(15,23,42,0.18)]"
    >
      {(dragProps) =>
        product ? (
          <>
            {/* Top Bar */}
            <div
              {...dragProps}
              className="px-4 pt-2 pb-2.5 shrink-0 border-b border-slate-100 select-none touch-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-2" />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Wróć"
                  className="w-9 h-9 rounded-full hover:bg-slate-100 text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                <h2 className="text-sm font-bold text-slate-900">Szczegóły produktu</h2>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(product.id)}
                  aria-label={isFavorite ? "Usuń z ulubionych" : "Dodaj do ulubionych"}
                  className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Heart
                    className={`w-5 h-5 transition-colors ${
                      isFavorite ? "fill-[#E32629] text-[#E32629]" : "text-slate-500"
                    }`}
                  />
                </button>
              </div>
            </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Product Photo */}
          <div className="relative rounded-2xl bg-[#F5F6F8] border border-slate-200/70 overflow-hidden">
            <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
              {product.isRescueItem && hasDiscount && (
                <span className="px-2 py-0.5 rounded-md bg-[#E32629] text-white text-[10px] font-bold tabular-nums whitespace-nowrap">
                  Paczka-niespodzianka -{savingsPct}%
                </span>
              )}
              {product.isLeaflet && (
                <span className="px-2 py-0.5 rounded-md bg-[#E32629] text-white text-[10px] font-bold tabular-nums whitespace-nowrap">
                  Gazetka -{savingsPct}%
                </span>
              )}
              {product.isAgeRestricted && (
                <span className="px-2 py-0.5 rounded-md bg-white border border-slate-300 text-[10px] font-bold text-slate-900">
                  18+
                </span>
              )}
            </div>

            <ProductVisual visualKey={product.visualKey} className="w-full h-52" />
          </div>

          {/* Title & Price */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {product.brand}
              </p>
              <h1 className="text-lg font-bold text-slate-900 leading-snug mt-0.5">
                {product.name}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">{product.subtitle}</p>
              {product.isRescueItem && (
                <p className="text-[11px] font-semibold text-[#E32629] mt-1 tabular-nums">
                  {product.expiryLabel ?? "Dziś"} ·{" "}
                  {isRescueSoldOut ? "wyprzedane" : `dostępne paczki: ${maxRescueQty}`}
                </p>
              )}
            </div>
            <div className="text-right shrink-0 tabular-nums">
              <div
                className={`text-lg font-bold leading-none ${
                  hasDiscount ? "text-[#E32629]" : "text-slate-900"
                }`}
              >
                {product.promoPrice.toFixed(2).replace(".", ",")} zł
              </div>
              <div className="text-[11px] font-medium text-slate-600 mt-0.5">
                za {product.unitType}
              </div>
              {hasDiscount && (
                <div className="text-[11px] text-slate-400 line-through mt-0.5">
                  {formatPln(product.regularPrice)}
                </div>
              )}
            </div>
          </div>

          {product.isRescueItem && (
            <div className="rounded-xl bg-[#F4F7FF] border border-[#1B3B8C]/15 px-3 py-2.5 text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-[#1B3B8C]">Zawartość jest niespodzianką: </span>
              sklep pakuje losowy zestaw produktów z krótką datą ważności o gwarantowanej wartości min.{" "}
              <strong className="tabular-nums">{formatPln(product.regularPrice)}</strong>.
            </div>
          )}

          {product.isAgeRestricted && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Nie sprzedajemy alkoholu nieletnim. Przy odbiorze zamówienia wymagane jest okazanie dokumentu tożsamości.
              </span>
            </div>
          )}

          {/* Description */}
          <div className="pt-1 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-500 mb-1">Opis produktu</h3>
            <p className="text-xs text-slate-700 leading-relaxed">{product.description}</p>
          </div>

          {/* Related Products */}
          {relatedProducts.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Podobne produkty
              </h3>
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {relatedProducts.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectProduct(rel)}
                    className="shrink-0 w-24 rounded-xl bg-[#F5F6F8] hover:bg-slate-200/60 border border-slate-200/70 p-2 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-full h-14 rounded-lg overflow-hidden bg-white">
                      <ProductVisual visualKey={rel.visualKey} className="w-full h-full" />
                    </div>
                    <p className="text-[11px] font-semibold text-slate-900 truncate mt-1.5">
                      {rel.name}
                    </p>
                    <p className="text-[11px] font-bold text-[#E32629] tabular-nums">
                      {rel.promoPrice.toFixed(2).replace(".", ",")} zł
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="px-4 py-3.5 bg-white border-t border-slate-200 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Ilość</span>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F5F6F8] border border-slate-200 p-1">
              <button
                type="button"
                onClick={() => adjustDraft(-product.step)}
                aria-label="Zmniejsz ilość"
                className="w-7 h-7 rounded-full bg-white text-slate-800 border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-bold text-slate-900 min-w-[54px] text-center tabular-nums">
                {formatQty(draftQty, product.unitType)}
              </span>
              <button
                type="button"
                disabled={maxRescueQty !== null && draftQty >= maxRescueQty}
                onClick={() => adjustDraft(product.step)}
                aria-label="Zwiększ ilość"
                className="w-7 h-7 rounded-full bg-[#E32629] text-white flex items-center justify-center hover:bg-[#c41c1f] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isRescueSoldOut}
              onClick={() => {
                onSetCartQty(product, draftQty);
                onClose();
              }}
              className="shrink-0 h-11 px-4 rounded-xl border border-[#1B3B8C]/25 bg-[#F4F7FF] hover:bg-[#1B3B8C]/10 disabled:opacity-50 text-[#1B3B8C] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              Do koszyka
            </button>
            <button
              type="button"
              disabled={isRescueSoldOut}
              onClick={() => onBuyNow(product, draftQty)}
              className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#E32629] hover:bg-[#c41c1f] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              {isRescueSoldOut ? "Wyprzedane" : `Kup teraz · ${formatPln(lineTotal)}`}
            </button>
          </div>
        </div>
          </>
        ) : null
      }
    </BottomSheet>
  );
}
