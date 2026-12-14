"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Check, RefreshCw, ShoppingBag, X } from "lucide-react";
import { getSubscriptionDiscountPercent } from "@/lib/pricing";
import { SUBSCRIPTION_WEEKDAYS } from "@/lib/subscriptions";
import { Product, SubscriptionFrequency } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { formatPln } from "./ProductCard";
import { ProductVisual } from "./ProductVisual";

interface SubscriptionBoxModalProps {
  box: Product | null;
  initialFrequency?: SubscriptionFrequency;
  initialWeekday?: string;
  onAddBox: (
    box: Product,
    frequency: SubscriptionFrequency,
    preferredWeekday: string
  ) => void;
  onOrderNow: (
    box: Product,
    frequency: SubscriptionFrequency,
    preferredWeekday: string
  ) => void;
  onClose: () => void;
}

const PLAN_OPTIONS: {
  id: SubscriptionFrequency;
  label: string;
  hint: string;
}[] = [
  { id: "weekly", label: "Co tydzień", hint: "Najlepsza cena" },
  { id: "biweekly", label: "Co 2 tygodnie", hint: "Stała zniżka" },
  { id: "monthly", label: "Co miesiąc", hint: "Raz w miesiącu" },
  { id: "once", label: "Jednorazowo", hint: "Bez subskrypcji" },
];

export const SUBSCRIPTION_FREQUENCY_LABEL: Record<SubscriptionFrequency, string> = {
  weekly: "Co tydzień",
  biweekly: "Co 2 tygodnie",
  monthly: "Co miesiąc",
  once: "Jednorazowo",
};

/**
 * Bottom-sheet configurator for subscription boxes (Fruit Box, Veggie Box, Breakfast Box)
 * allowing frequency, discount preview, preferred weekday, and immediate checkout.
 */
export function SubscriptionBoxModal({
  box: boxProp,
  initialFrequency = "weekly",
  initialWeekday = "Piątek",
  onAddBox,
  onOrderNow,
  onClose,
}: SubscriptionBoxModalProps) {
  const [cachedBox, setCachedBox] = useState<Product | null>(boxProp);
  const [frequency, setFrequency] = useState<SubscriptionFrequency>(initialFrequency);
  const [weekday, setWeekday] = useState<string>(initialWeekday);

  useEffect(() => {
    if (boxProp) {
      setCachedBox(boxProp);
      setFrequency(initialFrequency);
      setWeekday(initialWeekday);
    }
  }, [boxProp, initialFrequency, initialWeekday]);

  const box = boxProp ?? cachedBox;

  const discountPct = getSubscriptionDiscountPercent(frequency);
  const finalBoxPrice = box
    ? Math.round(box.promoPrice * (1 - discountPct / 100) * 100) / 100
    : 0;
  const savings = box ? Math.round((box.promoPrice - finalBoxPrice) * 100) / 100 : 0;

  return (
    <BottomSheet
      isOpen={Boolean(boxProp)}
      onClose={onClose}
      ariaLabel={box ? box.name : "Konfiguracja boxa"}
      panelClassName="h-[95%] rounded-t-[28px] bg-white border-t border-slate-200 shadow-[0_-12px_36px_rgba(15,23,42,0.18)]"
    >
      {(dragProps) =>
        box ? (
          <>
            {/* Top Bar */}
            <div
              {...dragProps}
              className="px-4 pt-2 pb-2.5 shrink-0 border-b border-slate-100 select-none touch-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-2" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B3B8C]">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Box subskrypcyjny</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Zamknij konfigurację boxa"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              <div className="rounded-2xl bg-[#F5F6F8] border border-slate-200/70 overflow-hidden">
                <ProductVisual visualKey={box.visualKey} className="w-full h-44" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {box.brand}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 leading-snug mt-0.5">
                    {box.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{box.subtitle}</p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-lg font-bold text-[#1B3B8C] leading-none">
                    {formatPln(finalBoxPrice)}
                  </div>
                  {savings > 0 && (
                    <div className="text-[11px] text-slate-400 line-through mt-0.5">
                      {formatPln(box.promoPrice)}
                    </div>
                  )}
                  <div className="text-[10px] font-semibold text-emerald-700 mt-0.5">
                    {frequency === "once" ? "zakup 1×" : `za dostawę (-${discountPct}%)`}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{box.description}</p>

              {/* Box Contents */}
              {box.boxContents && box.boxContents.length > 0 && (
                <div className="rounded-2xl bg-[#F5F6F8] border border-slate-200/70 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-slate-900">Zawartość boxa</p>
                  <ul className="grid grid-cols-1 gap-1.5">
                    {box.boxContents.map((entry) => (
                      <li
                        key={entry}
                        className="flex items-center gap-2 text-xs text-slate-700"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1B3B8C] shrink-0" />
                        <span>{entry}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Frequency Selector */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-900">Wybierz plan</p>
                <div className="grid grid-cols-2 gap-2">
                  {PLAN_OPTIONS.map((plan) => {
                    const active = frequency === plan.id;
                    const pct = getSubscriptionDiscountPercent(plan.id);
                    const planPrice =
                      Math.round(box.promoPrice * (1 - pct / 100) * 100) / 100;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setFrequency(plan.id)}
                        className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer space-y-1 ${
                          active
                            ? "border-[#1B3B8C] bg-[#F4F7FF]"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-900">
                            {plan.label}
                          </span>
                          {pct > 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold tabular-nums">
                              -{pct}%
                            </span>
                          ) : (
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                active
                                  ? "bg-[#1B3B8C] text-white"
                                  : "border border-slate-300"
                              }`}
                            >
                              {active && <Check className="w-2.5 h-2.5 stroke-[2.5]" />}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] tabular-nums">
                          <span className="text-slate-500">{plan.hint}</span>
                          <span className="font-bold text-[#1B3B8C]">
                            {formatPln(planPrice)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preferred Weekday (Recurring Plans only) */}
              {frequency !== "once" && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#1B3B8C] shrink-0" />
                    Dzień realizacji
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SUBSCRIPTION_WEEKDAYS.map((day) => {
                      const active = weekday === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setWeekday(day)}
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? "border-[#1B3B8C] bg-[#1B3B8C] text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Bottom Bar */}
            <div className="px-4 py-3.5 bg-white border-t border-slate-200 space-y-2 shrink-0">
              <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                <span>
                  {frequency === "once"
                    ? "Zakup jednorazowy"
                    : `${SUBSCRIPTION_FREQUENCY_LABEL[frequency]} · ${weekday}`}
                </span>
                <span className="font-semibold text-[#1B3B8C]">
                  +{Math.floor(finalBoxPrice * 10)} pkt
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAddBox(box, frequency, weekday);
                    onClose();
                  }}
                  className="shrink-0 h-11 px-4 rounded-xl border border-[#1B3B8C]/25 bg-[#F4F7FF] hover:bg-[#1B3B8C]/10 text-[#1B3B8C] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  Do koszyka
                </button>
                <button
                  type="button"
                  onClick={() => onOrderNow(box, frequency, weekday)}
                  className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#E32629] hover:bg-[#c41c1f] text-white text-xs font-bold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  {frequency === "once" ? "Kup teraz" : "Subskrybuj"} ·{" "}
                  {formatPln(finalBoxPrice)}
                </button>
              </div>
            </div>
          </>
        ) : null
      }
    </BottomSheet>
  );
}
