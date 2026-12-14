"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Store as StoreIcon,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { formatStoreLocality } from "@/lib/format";
import { DELIVERY_FEE_PLN, getSubscriptionDiscountPercent } from "@/lib/pricing";
import {
  getAvailableTodaySlots,
  getTomorrowSlots,
  isTodayExpressAvailable,
} from "@/lib/slots";
import {
  CartPricingResult,
  Coupon,
  CustomerSubscription,
  DeliveryAddress,
  FulfillmentMode,
  Order,
  PaymentMethod,
  Product,
  Store,
  SubscriptionFrequency,
  UserProfile,
} from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { formatPln, formatQty } from "./ProductCard";
import { ProductVisual } from "./ProductVisual";
import { SUBSCRIPTION_FREQUENCY_LABEL } from "./SubscriptionBoxModal";

interface CheckoutModalProps {
  isOpen: boolean;
  pricing: CartPricingResult;
  fulfillmentMode: FulfillmentMode;
  selectedStore: Store;
  selectedAddress: DeliveryAddress | null;
  profile: UserProfile;
  onChangeQty: (product: Product, delta: number) => void;
  onChangeBoxFrequency: (productId: string, frequency: SubscriptionFrequency) => void;
  onRemoveProduct: (productId: string) => void;
  onChangeFulfillmentMode: (mode: FulfillmentMode) => void;
  onOpenStoreSelector: () => void;
  onOpenAddressSelector: () => void;
  onOrderCreated: (payload: {
    order: Order;
    profile: UserProfile;
    coupons: Coupon[];
    subscriptions?: CustomerSubscription[];
    products?: Product[];
  }) => void;
  onClose: () => void;
}

export function CheckoutModal({
  isOpen,
  pricing,
  fulfillmentMode,
  selectedStore,
  selectedAddress,
  profile,
  onChangeQty,
  onChangeBoxFrequency,
  onRemoveProduct,
  onChangeFulfillmentMode,
  onOpenStoreSelector,
  onOpenAddressSelector,
  onOrderCreated,
  onClose,
}: CheckoutModalProps) {
  const deliveryEtaMinutes = selectedAddress
    ? Math.max(25, selectedStore.prepMinutes + Math.round(selectedAddress.distanceKm * 6))
    : 35;
  const leadMinutes =
    fulfillmentMode === "delivery" ? deliveryEtaMinutes : selectedStore.prepMinutes;
  const expressLabel =
    fulfillmentMode === "delivery"
      ? `Szybka dostawa (~${deliveryEtaMinutes} min)`
      : `Dziś najszybciej (~${selectedStore.prepMinutes} min)`;

  const now = new Date();
  const todaySlots = getAvailableTodaySlots(now, leadMinutes, selectedStore.openHours);
  const expressAvailableToday = isTodayExpressAvailable(
    now,
    leadMinutes,
    selectedStore.openHours
  );
  const tomorrowSlots = getTomorrowSlots(selectedStore.openHours);
  const hasAnyTodayOption = expressAvailableToday || todaySlots.length > 0;

  const [pickupDay, setPickupDay] = useState<"today" | "tomorrow">(
    hasAnyTodayOption ? "today" : "tomorrow"
  );
  const [pickupSlot, setPickupSlot] = useState(
    expressAvailableToday
      ? expressLabel
      : todaySlots[0]
        ? `Dziś ${todaySlots[0]}`
        : `Jutro ${tomorrowSlots[1] ?? tomorrowSlots[0]}`
  );
  const [deliveryNotes, setDeliveryNotes] = useState(selectedAddress?.notes ?? "");
  const [leaveAtDoor, setLeaveAtDoor] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("blik");
  const [blikCode, setBlikCode] = useState("");
  const [ageVerified, setAgeVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentStage, setPaymentStage] = useState<"idle" | "authorizing">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (expressAvailableToday) {
      setPickupDay("today");
      setPickupSlot(expressLabel);
    } else if (todaySlots.length > 0) {
      setPickupDay("today");
      setPickupSlot(`Dziś ${todaySlots[0]}`);
    } else {
      setPickupDay("tomorrow");
      setPickupSlot(`Jutro ${tomorrowSlots[1] ?? tomorrowSlots[0]}`);
    }
    // Reset chosen slot when fulfillment mode or store changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStore.id, selectedStore.prepMinutes, fulfillmentMode, expressLabel]);

  useEffect(() => {
    setDeliveryNotes(selectedAddress?.notes ?? "");
  }, [selectedAddress?.id, selectedAddress?.notes]);

  useEffect(() => {
    if (pricing.requiresAgeVerification && leaveAtDoor) {
      setLeaveAtDoor(false);
    }
  }, [pricing.requiresAgeVerification, leaveAtDoor]);

  const handleSelectDay = (day: "today" | "tomorrow") => {
    setPickupDay(day);
    if (day === "today") {
      if (expressAvailableToday) {
        setPickupSlot(expressLabel);
      } else if (todaySlots[0]) {
        setPickupSlot(`Dziś ${todaySlots[0]}`);
      }
    } else {
      setPickupSlot(`Jutro ${tomorrowSlots[1] ?? tomorrowSlots[0]}`);
    }
  };

  const belowDeliveryMin =
    fulfillmentMode === "delivery" && pricing.itemsFinalTotal < pricing.minDeliveryOrder;
  const qualifiesFreeDelivery =
    pricing.itemsFinalTotal >= pricing.freeDeliveryThreshold;
  const recurringLines = pricing.lines.filter(
    (l) =>
      l.product.isSubscriptionBox &&
      l.subscriptionFrequency &&
      l.subscriptionFrequency !== "once"
  );
  const hasRecurringSubscription = recurringLines.length > 0;

  const handlePayAndOrder = async () => {
    setError(null);
    if (pricing.lines.length === 0) return;

    if (fulfillmentMode === "delivery") {
      if (!selectedAddress) {
        setError("Wybierz adres dostawy przed złożeniem zamówienia.");
        return;
      }
      if (belowDeliveryMin) {
        setError(
          `Minimalna wartość produktów dla dostawy to ${formatPln(pricing.minDeliveryOrder)}.`
        );
        return;
      }
    }

    if (pickupDay === "today" && !hasAnyTodayOption) {
      setError("Na dziś nie ma już dostępnych okien realizacji. Wybierz termin na jutro.");
      return;
    }

    if (pricing.requiresAgeVerification && !ageVerified) {
      setError("Zaznacz potwierdzenie ukończenia 18 lat, aby zamówić alkohol.");
      return;
    }

    if (paymentMethod === "blik" && !/^\d{6}$/.test(blikCode.trim())) {
      setError("Wpisz 6-cyfrowy kod BLIK.");
      return;
    }

    setSubmitting(true);
    setPaymentStage("authorizing");

    try {
      await new Promise((resolve) => setTimeout(resolve, 900));

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: selectedStore.id,
          fulfillmentMode,
          deliveryAddressId: fulfillmentMode === "delivery" ? selectedAddress?.id ?? null : null,
          deliveryNotes: fulfillmentMode === "delivery" ? deliveryNotes : undefined,
          leaveAtDoor: fulfillmentMode === "delivery" ? leaveAtDoor : false,
          pickupSlot,
          paymentMethod,
          blikCode: blikCode.trim(),
          ageVerifiedConfirmed: ageVerified,
          items: pricing.lines.map((l) => ({
            productId: l.product.id,
            quantity: l.quantity,
            subscriptionFrequency: l.subscriptionFrequency,
            preferredWeekday: l.preferredWeekday,
          })),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        order?: Order;
        profile?: UserProfile;
        coupons?: Coupon[];
        subscriptions?: CustomerSubscription[];
        products?: Product[];
      };

      if (!res.ok || !data.order || !data.profile || !data.coupons) {
        setError(data.error ?? "Nie udało się zrealizować płatności.");
        return;
      }

      setBlikCode("");
      setAgeVerified(false);
      setLeaveAtDoor(false);
      setError(null);

      onOrderCreated({
        order: data.order,
        profile: data.profile,
        coupons: data.coupons,
        subscriptions: data.subscriptions,
        products: data.products,
      });
    } catch {
      setError("Błąd połączenia podczas przetwarzania płatności.");
    } finally {
      setSubmitting(false);
      setPaymentStage("idle");
    }
  };

  const daySlots = pickupDay === "today" ? todaySlots : tomorrowSlots;

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Koszyk"
      panelClassName="rounded-t-[28px] bg-[#F5F6F8] max-h-[97%] border-t border-slate-200 shadow-[0_-12px_36px_rgba(15,23,42,0.18)]"
    >
      {(dragProps) => (
        <>
          {/* Header */}
          <div
            {...dragProps}
            className="bg-white px-4 pt-2.5 pb-3.5 border-b border-slate-200 shrink-0 select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-2.5" />
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Koszyk{pricing.lines.length > 0 ? ` (${pricing.lines.length})` : ""}
                </h2>
                <p className="text-[11px] font-medium text-slate-500">
                  {fulfillmentMode === "delivery"
                    ? "Dostawa zakupów pod adres"
                    : "Odbiór osobisty w sklepie"}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij koszyk"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {pricing.lines.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200/80 p-8 text-center">
              <ShoppingBag className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">Koszyk jest pusty</p>
              <p className="text-xs text-slate-500 mt-1">
                Dodaj produkty z oferty, aby złożyć zamówienie z odbiorem w sklepie lub dostawą pod adres.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Fulfillment Mode + Location + Time Slot */}
              <section className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">Sposób realizacji</h3>
                    <span className="text-[11px] font-medium text-slate-500">
                      {fulfillmentMode === "delivery" ? "Kurier pod adres" : "Odbiór osobisty"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeFulfillmentMode("pickup")}
                      className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                        fulfillmentMode === "pickup"
                          ? "border-[#1B3B8C] bg-[#F4F7FF]"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <StoreIcon
                          className={`w-4 h-4 shrink-0 ${
                            fulfillmentMode === "pickup" ? "text-[#1B3B8C]" : "text-slate-500"
                          }`}
                        />
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold tabular-nums">
                          0,00 zł
                        </span>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 leading-tight">
                          Odbiór w sklepie
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                          {fulfillmentMode === "pickup"
                            ? `${formatStoreLocality(selectedStore.name)} · ~${selectedStore.prepMinutes} min`
                            : `Gotowe za ~${selectedStore.prepMinutes} min`}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onChangeFulfillmentMode("delivery")}
                      className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                        fulfillmentMode === "delivery"
                          ? "border-[#E32629] bg-[#FFF5F5]"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <Truck
                          className={`w-4 h-4 shrink-0 ${
                            fulfillmentMode === "delivery" ? "text-[#E32629]" : "text-slate-500"
                          }`}
                        />
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                            qualifiesFreeDelivery
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {qualifiesFreeDelivery
                            ? "0,00 zł"
                            : formatPln(DELIVERY_FEE_PLN)}
                        </span>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 leading-tight">
                          Dostawa
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                          ~{deliveryEtaMinutes} min · od {pricing.minDeliveryOrder} zł
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Delivery Free-Threshold / Min Order Progress */}
                {fulfillmentMode === "delivery" && (
                  <div className="px-3.5 py-2.5 bg-[#FAFBFD] space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                      <span className="font-semibold text-slate-800">
                        {belowDeliveryMin
                          ? `Brakuje ${formatPln(
                              pricing.minDeliveryOrder - pricing.itemsFinalTotal
                            )} do min. ${pricing.minDeliveryOrder} zł`
                          : pricing.freeDeliveryRemaining > 0
                            ? `Brakuje ${formatPln(
                                pricing.freeDeliveryRemaining
                              )} do darmowej dostawy`
                            : "Masz darmową dostawę"}
                      </span>
                      <span className="font-semibold text-slate-500 shrink-0 whitespace-nowrap">
                        od {pricing.freeDeliveryThreshold} zł
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          belowDeliveryMin
                            ? "bg-[#E32629]"
                            : pricing.freeDeliveryRemaining === 0
                              ? "bg-emerald-500"
                              : "bg-[#1B3B8C]"
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (pricing.itemsFinalTotal / pricing.freeDeliveryThreshold) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Store or Delivery Address Details */}
                {fulfillmentMode === "delivery" ? (
                  <div className="p-3.5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <MapPin className="w-4 h-4 text-[#E32629] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-slate-500">
                            Adres dostawy · ze sklepu {formatStoreLocality(selectedStore.name)}
                          </p>
                          {selectedAddress ? (
                            <>
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {selectedAddress.label} · {selectedAddress.street}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {selectedAddress.postalCode} {selectedAddress.city}
                              </p>
                            </>
                          ) : (
                            <p className="text-sm font-semibold text-[#E32629]">
                              Wybierz adres dostawy
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenAddressSelector}
                        className="text-xs font-semibold text-[#1B3B8C] hover:underline shrink-0 cursor-pointer"
                      >
                        Zmień
                      </button>
                    </div>

                    <input
                      type="text"
                      value={deliveryNotes}
                      onChange={(e) => setDeliveryNotes(e.target.value)}
                      placeholder="Uwagi dla kuriera (np. kod do domofonu)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1B3B8C]"
                    />

                    <label
                      className={`flex items-center justify-between gap-2 text-xs ${
                        pricing.requiresAgeVerification
                          ? "opacity-60 cursor-not-allowed"
                          : "cursor-pointer"
                      }`}
                    >
                      <span className="text-slate-700 font-medium">
                        Zostaw zakupy pod drzwiami
                        {pricing.requiresAgeVerification && (
                          <span className="block text-[10px] text-amber-700">
                            Niedostępne przy zamówieniach z alkoholem (18+)
                          </span>
                        )}
                      </span>
                      <input
                        type="checkbox"
                        checked={leaveAtDoor}
                        disabled={pricing.requiresAgeVerification}
                        onChange={(e) => setLeaveAtDoor(e.target.checked)}
                        className="w-4 h-4 accent-[#1B3B8C] rounded"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="p-3.5 flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <MapPin className="w-4 h-4 text-[#E32629] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500">Miejsce odbioru</p>
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {selectedStore.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {selectedStore.address}, {selectedStore.city}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenStoreSelector}
                      className="text-xs font-semibold text-[#1B3B8C] hover:underline shrink-0 cursor-pointer"
                    >
                      Zmień
                    </button>
                  </div>
                )}

                {/* Schedule Picker */}
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-slate-900">
                        {fulfillmentMode === "delivery" ? "Godzina dostawy" : "Godzina odbioru"}
                      </h3>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {fulfillmentMode === "delivery"
                          ? `Realizacja ze sklepu ${formatStoreLocality(selectedStore.name)}`
                          : `Sklep czynny ${selectedStore.openHours}`}
                      </p>
                    </div>

                    {/* Day Switcher: Dziś / Jutro */}
                    <div className="inline-flex rounded-lg bg-[#F5F6F8] border border-slate-200 p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSelectDay("today")}
                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          pickupDay === "today"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        Dziś
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectDay("tomorrow")}
                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          pickupDay === "tomorrow"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        Jutro
                      </button>
                    </div>
                  </div>

                  {/* Express Option (Today only when store still open) */}
                  {pickupDay === "today" && expressAvailableToday && (
                    <button
                      type="button"
                      onClick={() => setPickupSlot(expressLabel)}
                      className={`w-full rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        pickupSlot === expressLabel
                          ? "border-[#E32629] bg-[#FFF5F5]"
                          : "border-slate-200 bg-[#F5F6F8] hover:bg-slate-200/50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Clock
                          className={`w-4 h-4 shrink-0 ${
                            pickupSlot === expressLabel ? "text-[#E32629]" : "text-slate-500"
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900">
                            {fulfillmentMode === "delivery"
                              ? "Szybka dostawa pod adres"
                              : "Najszybciej jak to możliwe"}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {fulfillmentMode === "delivery"
                              ? `Kurier pod drzwiami za ok. ${deliveryEtaMinutes} min`
                              : `Gotowe do odbioru za ok. ${selectedStore.prepMinutes} min`}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                          pickupSlot === expressLabel
                            ? "bg-[#E32629] text-white"
                            : "border border-slate-300 bg-white"
                        }`}
                      >
                        {pickupSlot === expressLabel && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </span>
                    </button>
                  )}

                  {/* Scheduled 30-min Windows */}
                  {daySlots.length > 0 ? (
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5">
                        {pickupDay === "today"
                          ? "Lub wybierz konkretny przedział dzisiaj"
                          : "Wybierz przedział godzinowy na jutro"}
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {daySlots.map((windowStr) => {
                          const fullLabel = `${
                            pickupDay === "today" ? "Dziś" : "Jutro"
                          } ${windowStr}`;
                          const active = pickupSlot === fullLabel;
                          return (
                            <button
                              key={fullLabel}
                              type="button"
                              onClick={() => setPickupSlot(fullLabel)}
                              className={`py-2 px-1.5 rounded-xl border text-[11px] font-semibold text-center transition-colors cursor-pointer tabular-nums ${
                                active
                                  ? "border-[#1B3B8C] bg-[#1B3B8C] text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {windowStr}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#F5F6F8] border border-slate-200/80 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        {expressAvailableToday
                          ? "Brak późniejszych przedziałów na dziś."
                          : "Sklep kończy dziś realizację zamówień."}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectDay("tomorrow")}
                        className="shrink-0 font-semibold text-[#1B3B8C] hover:underline cursor-pointer"
                      >
                        Wybierz jutro
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* 2. Cart Items with Product Photos & Totals */}
              <section className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                <div className="px-3.5 py-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900">Twoje zakupy</h3>
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {formatPln(pricing.itemsFinalTotal)}
                  </span>
                </div>

                {pricing.lines.map((line) => (
                  <div key={line.product.id} className="p-3 flex items-start gap-3">
                    {/* Product Thumbnail */}
                    <div className="w-16 h-16 rounded-xl bg-[#F5F6F8] border border-slate-200/70 overflow-hidden shrink-0">
                      <ProductVisual
                        visualKey={line.product.visualKey}
                        className="w-full h-full"
                      />
                    </div>

                    {/* Details + Controls */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 leading-snug line-clamp-2">
                            {line.product.name}
                            {line.product.isAgeRestricted && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                18+
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {formatPln(line.product.promoPrice)} /{" "}
                            {line.product.isSubscriptionBox ? "box" : line.product.unitType}
                            {line.subscriptionDiscount > 0 && (
                              <span className="ml-1.5 text-emerald-700 font-medium">
                                · subskrypcja -{formatPln(line.subscriptionDiscount)}
                              </span>
                            )}
                            {line.couponDiscount > 0 && (
                              <span className="ml-1.5 text-emerald-700 font-medium">
                                · rabat -{formatPln(line.couponDiscount)}
                              </span>
                            )}
                          </p>
                          {line.product.isSubscriptionBox && line.subscriptionFrequency && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {(
                                [
                                  { id: "weekly", label: "Co tydzień" },
                                  { id: "biweekly", label: "Co 2 tyg." },
                                  { id: "monthly", label: "Co mies." },
                                  { id: "once", label: "1×" },
                                ] as const
                              ).map((opt) => {
                                const active = line.subscriptionFrequency === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => onChangeBoxFrequency(line.product.id, opt.id)}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                                      active
                                        ? "bg-[#1B3B8C] text-white"
                                        : "bg-[#F5F6F8] text-slate-600 hover:bg-slate-200/70"
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveProduct(line.product.id)}
                          aria-label={`Usuń ${line.product.name}`}
                          className="text-slate-400 hover:text-[#E32629] p-1 -mr-1 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1 rounded-full bg-[#F5F6F8] border border-slate-200 p-0.5">
                          <button
                            type="button"
                            onClick={() => onChangeQty(line.product, -line.product.step)}
                            aria-label={`Zmniejsz ilość: ${line.product.name}`}
                            className="w-6 h-6 rounded-full bg-white text-slate-700 border border-slate-200/80 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-[11px] font-semibold text-slate-900 tabular-nums">
                            {formatQty(line.quantity, line.product.unitType)}
                          </span>
                          <button
                            type="button"
                            disabled={
                              line.product.isRescueItem &&
                              line.quantity >= (line.product.rescueStock ?? 0)
                            }
                            onClick={() => onChangeQty(line.product, line.product.step)}
                            aria-label={`Zwiększ ilość: ${line.product.name}`}
                            className="w-6 h-6 rounded-full bg-[#E32629] text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatPln(line.finalSubtotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Totals Breakdown */}
                <div className="p-3.5 bg-[#FAFAFB] space-y-1.5 text-xs tabular-nums">
                  {(pricing.leafletSavings > 0 || pricing.rescueSavings > 0) && (
                    <div className="flex justify-between text-slate-500">
                      <span>Wartość w cenie regularnej</span>
                      <span className="line-through">{formatPln(pricing.regularTotal)}</span>
                    </div>
                  )}
                  {pricing.leafletSavings > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Oszczędzasz z gazetki</span>
                      <span>-{formatPln(pricing.leafletSavings)}</span>
                    </div>
                  )}
                  {pricing.rescueSavings > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Oszczędzasz (paczki-niespodzianki)</span>
                      <span>-{formatPln(pricing.rescueSavings)}</span>
                    </div>
                  )}
                  {pricing.subscriptionDiscountTotal > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Rabat subskrypcyjny</span>
                      <span>-{formatPln(pricing.subscriptionDiscountTotal)}</span>
                    </div>
                  )}
                  {pricing.appliedCoupons.map((c) => (
                    <div
                      key={c.couponId}
                      className="flex justify-between text-[#1B3B8C] font-medium"
                    >
                      <span>Kupon: {c.title}</span>
                      <span>-{formatPln(c.discountAmount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-slate-700 font-medium">
                    <span>
                      {fulfillmentMode === "delivery" ? "Dostawa pod adres" : "Odbiór w sklepie"}
                    </span>
                    <span
                      className={
                        fulfillmentMode === "pickup" || pricing.deliveryFee === 0
                          ? "text-emerald-700 font-semibold"
                          : ""
                      }
                    >
                      {fulfillmentMode === "pickup" || pricing.deliveryFee === 0
                        ? "0,00 zł"
                        : formatPln(pricing.deliveryFee)}
                    </span>
                  </div>
                  <div className="pt-2 mt-1 border-t border-slate-200/80 flex justify-between items-baseline">
                    <span className="text-sm font-bold text-slate-900">Do zapłaty</span>
                    <span className="text-base font-bold text-slate-900">
                      {formatPln(pricing.finalTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                    <span>Punkty za zamówienie</span>
                    <span className="font-semibold text-[#1B3B8C]">
                      +{pricing.pointsEarned} pkt
                      {pricing.pointsSpent > 0 ? ` (zużywasz ${pricing.pointsSpent})` : ""}
                    </span>
                  </div>
                  {pricing.pointsSpent > profile.pointsBalance && (
                    <p className="text-[11px] font-semibold text-[#E32629]">
                      Niewystarczające saldo punktów ({profile.pointsBalance} pkt).
                    </p>
                  )}
                </div>
              </section>

              {/* 3. Subscription Schedule Summary (when cart includes recurring box) */}
              {hasRecurringSubscription && (
                <section className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 text-[#1B3B8C]" />
                    Harmonogram subskrypcji
                  </h3>
                  <div className="space-y-1.5">
                    {recurringLines.map((line) => {
                      const freq = line.subscriptionFrequency!;
                      const pct = getSubscriptionDiscountPercent(freq);
                      return (
                        <div
                          key={line.product.id}
                          className="rounded-xl bg-[#F5F6F8] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {line.product.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {SUBSCRIPTION_FREQUENCY_LABEL[freq]} · {line.preferredWeekday ?? "Piątek"} ·{" "}
                              {fulfillmentMode === "delivery" ? "dostawa" : "odbiór"}
                            </p>
                          </div>
                          <span className="font-bold text-[#1B3B8C] shrink-0 tabular-nums">
                            {formatPln(line.finalSubtotal)} (-{pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 4. 18+ Verification Gate */}
              {pricing.requiresAgeVerification && (
                <label className="flex items-start gap-2.5 rounded-2xl bg-amber-50 border border-amber-300 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ageVerified}
                    onChange={(e) => setAgeVerified(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#E32629] rounded"
                  />
                  <div className="text-xs text-amber-950">
                    <p className="font-semibold flex items-center gap-1 text-slate-900">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                      Potwierdzenie pełnoletności (18+)
                    </p>
                    <p className="text-[11px] text-amber-900 mt-0.5">
                      {fulfillmentMode === "delivery"
                        ? "Oświadczam, że mam ukończone 18 lat i okażę dokument tożsamości kurierowi przy odbiorze alkoholu."
                        : "Oświadczam, że mam ukończone 18 lat i okażę dokument tożsamości przy odbiorze alkoholu w sklepie."}
                    </p>
                  </div>
                </label>
              )}

              {/* 4. Payment Method */}
              <section className="rounded-2xl bg-white p-3.5 border border-slate-200/80 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-900">Płatność</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "blik" as PaymentMethod, label: "BLIK", icon: Smartphone },
                    { id: "card" as PaymentMethod, label: "Karta •••• 4829", icon: CreditCard },
                    { id: "apple_pay" as PaymentMethod, label: "Apple Pay", icon: Lock },
                    { id: "google_pay" as PaymentMethod, label: "Google Pay", icon: Lock },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? "border-[#E32629] bg-[#FFF5F5] text-[#E32629]"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "blik" && (
                  <div className="pt-1">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      6-cyfrowy kod BLIK
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={blikCode}
                      onChange={(e) => setBlikCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="000000"
                      className="w-full rounded-xl border border-slate-300 focus:border-[#1B3B8C] outline-none px-3.5 py-2 font-mono text-base font-bold tracking-[0.35em] text-center text-slate-900 tabular-nums"
                    />
                  </div>
                )}

                {paymentMethod !== "blik" && (
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1 tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Kwota obciążenia:{" "}
                    <strong className="text-slate-900">{formatPln(pricing.finalTotal)}</strong>
                  </p>
                )}
              </section>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-[#E32629]">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer CTA */}
        {pricing.lines.length > 0 && (
          <div className="bg-white border-t border-slate-200 p-4 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 tabular-nums">
              <span className="truncate">
                {fulfillmentMode === "delivery" ? "Dostawa" : "Odbiór"}: {pickupSlot}
              </span>
              <span className="font-semibold text-[#1B3B8C] shrink-0 ml-2">
                +{pricing.pointsEarned} pkt
              </span>
            </div>
            <button
              type="button"
              disabled={
                submitting ||
                belowDeliveryMin ||
                pricing.pointsSpent > profile.pointsBalance ||
                (pickupDay === "today" && !hasAnyTodayOption)
              }
              onClick={handlePayAndOrder}
              className="w-full h-12 px-4 rounded-xl bg-[#E32629] hover:bg-[#c41c1f] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              {paymentStage === "authorizing" ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Przetwarzanie płatności...
                </>
              ) : (
                <>
                  {hasRecurringSubscription ? "Zapłać i subskrybuj" : "Zapłać i zamów"} ·{" "}
                  {formatPln(pricing.finalTotal)}
                </>
              )}
            </button>
          </div>
        )}
        </>
      )}
    </BottomSheet>
  );
}
