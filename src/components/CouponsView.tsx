"use client";

import React, { useMemo, useState } from "react";
import { Check, QrCode } from "lucide-react";
import { getAvailableCouponPoints } from "@/lib/pricing";
import { Coupon, Product } from "@/lib/types";
import { ProductVisual } from "./ProductVisual";

type CouponTabFilter = "all" | "free" | "points" | "active";

interface CouponsViewProps {
  coupons: Coupon[];
  products: Product[];
  pointsBalance: number;
  onToggleCoupon: (couponId: string) => void;
  onOpenCardModal: () => void;
}

function resolveCouponVisualKey(coupon: Coupon, products: Product[]): string {
  if (coupon.targetProductId) {
    const targetProduct = products.find((p) => p.id === coupon.targetProductId);
    if (targetProduct) return targetProduct.visualKey;
  }
  if (coupon.targetCategory === "wedliny-i-sery") return "cat-deli";
  if (coupon.targetCategory === "spizarnia") return "cat-pantry";
  if (coupon.targetCategory === "przekaski") return "cat-snacks";
  if (coupon.targetCategory === "napoje") return "milk";
  if (coupon.targetCategory === "alkohol") return "warka-beer";
  return "cat-all";
}

function PromoCouponList({
  coupons,
  products,
  onToggleCoupon,
}: {
  coupons: Coupon[];
  products: Product[];
  onToggleCoupon: (couponId: string) => void;
}) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
      {coupons.map((coupon) => {
        const visualKey = resolveCouponVisualKey(coupon, products);

        return (
          <div
            key={coupon.id}
            className={`px-3.5 py-3 flex items-center gap-3 ${
              coupon.isRedeemed ? "opacity-60" : ""
            }`}
          >
            <div className="w-13 h-13 rounded-xl bg-[#F5F6F8] overflow-hidden shrink-0">
              <ProductVisual visualKey={visualKey} className="w-full h-full" />
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="text-[13.5px] font-semibold text-slate-900 leading-snug">
                {coupon.title}
              </h3>
              <p className="text-[11.5px] text-slate-500 leading-snug mt-0.5 tabular-nums">
                {coupon.subtitle} · do {coupon.validUntil}
              </p>
            </div>

            <div className="shrink-0">
              {coupon.isRedeemed ? (
                <span className="h-8 px-2.5 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium inline-flex items-center whitespace-nowrap">
                  Wykorzystany
                </span>
              ) : coupon.isActive ? (
                <span className="h-8 px-2.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap">
                  <Check className="w-3.5 h-3.5 stroke-[2.4]" />
                  Aktywny
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleCoupon(coupon.id)}
                  className="h-8 px-3 rounded-lg bg-[#E32629] hover:bg-[#c41c1f] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Aktywuj
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PointsRewardGrid({
  coupons,
  products,
  availablePoints,
  onToggleCoupon,
}: {
  coupons: Coupon[];
  products: Product[];
  availablePoints: number;
  onToggleCoupon: (couponId: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {coupons.map((coupon) => {
        const visualKey = resolveCouponVisualKey(coupon, products);
        const notEnoughPoints =
          !coupon.isActive &&
          coupon.pointsCost > 0 &&
          coupon.pointsCost > availablePoints;

        return (
          <article
            key={coupon.id}
            className={`rounded-2xl bg-white border border-slate-200/80 p-2.5 flex flex-col justify-between ${
              coupon.isRedeemed ? "opacity-60" : ""
            }`}
          >
            <div>
              <div className="rounded-xl bg-[#F5F6F8] overflow-hidden aspect-[16/10]">
                <ProductVisual visualKey={visualKey} className="w-full h-full" />
              </div>

              <div className="mt-2 px-0.5">
                <h3 className="text-[13px] font-semibold text-slate-900 leading-snug line-clamp-2">
                  {coupon.title}
                </h3>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2 tabular-nums">
                  {coupon.subtitle} · do {coupon.validUntil}
                </p>
              </div>
            </div>

            <div className="mt-2.5">
              {coupon.isRedeemed ? (
                <span className="w-full h-8 rounded-xl bg-slate-100 text-slate-500 text-xs font-medium flex items-center justify-center">
                  Wykorzystany
                </span>
              ) : coupon.isActive ? (
                <span className="w-full h-8 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold flex items-center justify-center gap-1">
                  <Check className="w-3.5 h-3.5 stroke-[2.4]" />
                  Aktywny
                </span>
              ) : (
                <button
                  type="button"
                  disabled={notEnoughPoints}
                  onClick={() => onToggleCoupon(coupon.id)}
                  className="w-full h-8 px-2 rounded-xl bg-[#1B3B8C] hover:bg-[#162f72] text-white text-xs font-semibold transition-colors cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed tabular-nums whitespace-nowrap"
                >
                  {notEnoughPoints
                    ? `Brakuje ${coupon.pointsCost - availablePoints} pkt`
                    : `Odbierz · ${coupon.pointsCost} pkt`}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

/**
 * Coupons & Loyalty Rewards zone with a flat points/card bar, single-row
 * segmented filter control, hairline-grouped promo rows, and 2-column
 * point-exchange rewards grid.
 */
export function CouponsView({
  coupons,
  products,
  pointsBalance,
  onToggleCoupon,
  onOpenCardModal,
}: CouponsViewProps) {
  const [filter, setFilter] = useState<CouponTabFilter>("all");

  const freeCoupons = useMemo(
    () => coupons.filter((c) => c.pointsCost === 0),
    [coupons]
  );
  const pointsCoupons = useMemo(
    () => coupons.filter((c) => c.pointsCost > 0),
    [coupons]
  );
  const activeCoupons = useMemo(
    () => coupons.filter((c) => c.isActive && !c.isRedeemed),
    [coupons]
  );
  const { reservedPoints, availablePoints } = useMemo(
    () => getAvailableCouponPoints(pointsBalance, coupons),
    [pointsBalance, coupons]
  );

  const visibleFreeCoupons = useMemo(() => {
    if (filter === "points") return [];
    if (filter === "active") return freeCoupons.filter((c) => c.isActive && !c.isRedeemed);
    return freeCoupons;
  }, [filter, freeCoupons]);

  const visiblePointsCoupons = useMemo(() => {
    if (filter === "free") return [];
    if (filter === "active") return pointsCoupons.filter((c) => c.isActive && !c.isRedeemed);
    return pointsCoupons;
  }, [filter, pointsCoupons]);

  const hasVisibleCoupons =
    visibleFreeCoupons.length > 0 || visiblePointsCoupons.length > 0;

  return (
    <div className="space-y-4">
      {/* Compact Loyalty Balance & Card Bar */}
      <section className="rounded-2xl bg-white border border-slate-200/80 px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-[11px] font-medium text-slate-500">
              Saldo punktów
            </span>
            <span className="text-base font-bold text-slate-900 tabular-nums">
              {pointsBalance} pkt
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {reservedPoints > 0
              ? `Dostępne: ${availablePoints} pkt · zarezerwowane: ${reservedPoints} pkt`
              : `1 zł = 10 pkt · aktywne: ${activeCoupons.length}`}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCardModal}
          className="h-9 px-3 rounded-xl bg-[#F5F6F8] hover:bg-slate-200/70 border border-slate-200/80 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <QrCode className="w-3.5 h-3.5 text-[#1B3B8C] shrink-0" />
          Pokaż kartę
        </button>
      </section>

      {/* Single-Row Segmented Filter Control */}
      <div
        role="tablist"
        aria-label="Filtruj kupony"
        className="grid grid-cols-4 bg-slate-200/65 p-1 rounded-xl gap-1"
      >
        {(
          [
            { id: "all", label: "Wszystkie" },
            { id: "free", label: "Kupony" },
            { id: "points", label: "Za punkty" },
            { id: "active", label: "Aktywne" },
          ] as const
        ).map((tab) => {
          const selected = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setFilter(tab.id)}
              className={`h-8 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap px-1 ${
                selected
                  ? "bg-white text-slate-900 border border-slate-200/60"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Coupons & Rewards Content */}
      {!hasVisibleCoupons ? (
        <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-7 text-center space-y-2.5">
          <p className="text-xs font-medium text-slate-500">
            Brak aktywnych kuponów
          </p>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="h-9 px-4 rounded-xl bg-[#1B3B8C] hover:bg-[#162f72] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Przejdź do wszystkich
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleFreeCoupons.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-sm font-bold text-slate-900">
                  Kupony dla Ciebie
                </h2>
                <span className="text-xs font-medium text-slate-400 tabular-nums">
                  {visibleFreeCoupons.length} poz.
                </span>
              </div>
              <PromoCouponList
                coupons={visibleFreeCoupons}
                products={products}
                onToggleCoupon={onToggleCoupon}
              />
            </section>
          )}

          {visiblePointsCoupons.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-sm font-bold text-slate-900">
                  Za punkty
                </h2>
                <span className="text-xs font-medium text-slate-400 tabular-nums">
                  {visiblePointsCoupons.length} poz.
                </span>
              </div>
              <PointsRewardGrid
                coupons={visiblePointsCoupons}
                products={products}
                availablePoints={availablePoints}
                onToggleCoupon={onToggleCoupon}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
