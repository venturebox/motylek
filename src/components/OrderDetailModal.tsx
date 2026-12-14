"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  MapPin,
  PackageCheck,
  Store as StoreIcon,
  X,
} from "lucide-react";
import { formatStoreLocality } from "@/lib/format";
import { downloadOrderReceiptPdf } from "@/lib/receiptPdf";
import { computeDeliveryTrackingSnapshot } from "@/lib/tracking";
import { DeliveryTrackingSnapshot, Order, OrderStatus } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { DeliveryTrackerMap } from "./DeliveryTrackerMap";
import { GoogleStoreMap } from "./GoogleStoreMap";
import { formatPln, formatQty } from "./ProductCard";

interface OrderDetailModalProps {
  order: Order | null;
  onOrderSynced?: (updated: Order) => void;
  onClose: () => void;
}

const PICKUP_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "paid", label: "Opłacone" },
  { key: "preparing", label: "Pakowanie" },
  { key: "ready", label: "Gotowe" },
  { key: "picked_up", label: "Odebrane" },
];

const DELIVERY_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "paid", label: "Przyjęte" },
  { key: "preparing", label: "Pakowanie" },
  { key: "in_delivery", label: "W drodze" },
  { key: "delivered", label: "Na miejscu" },
];

function OrderReceiptSection({
  order,
  onDownloadReceipt,
  downloaded,
}: {
  order: Order;
  onDownloadReceipt: () => void;
  downloaded: boolean;
}) {
  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100">
      <div className="px-4 py-2.5">
        <h3 className="text-xs font-semibold text-slate-500">
          Produkty ({order.items.length})
        </h3>
      </div>

      {order.items.map((item) => (
        <div
          key={item.id}
          className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
        >
          <div>
            <p className="font-semibold text-slate-900">
              {item.productName}
              {item.isAgeRestricted && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                  18+
                </span>
              )}
            </p>
            <p className="text-slate-500 tabular-nums">
              {item.brand} ·{" "}
              {formatQty(item.quantity, item.unitLabel.includes("kg") ? "kg" : "szt")}
            </p>
          </div>
          <span className="font-bold text-slate-900 shrink-0 tabular-nums">
            {formatPln(item.lineTotal)}
          </span>
        </div>
      ))}

      <div className="p-4 space-y-1 text-xs tabular-nums">
        {order.discountTotal > 0 && (
          <div className="flex justify-between text-emerald-700 font-medium">
            <span>Naliczony rabat</span>
            <span>-{formatPln(order.discountTotal)}</span>
          </div>
        )}
        {order.deliveryFee > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>Dostawa kurierem</span>
            <span>{formatPln(order.deliveryFee)}</span>
          </div>
        )}
        <div className="flex justify-between text-sm font-bold text-slate-900">
          <span>
            Zapłacono ({order.paymentMethod.toUpperCase().replace("_", " ")})
          </span>
          <span>{formatPln(order.finalTotal)}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 pt-1">
          <span>Naliczono punktów</span>
          <span className="font-semibold text-[#1B3B8C]">
            +{order.pointsEarned} pkt
          </span>
        </div>
      </div>

      <div className="p-3 bg-[#FAFBFD]">
        <button
          type="button"
          onClick={onDownloadReceipt}
          className="w-full py-2.5 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#1B3B8C] hover:text-[#1B3B8C] text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {downloaded ? "Pobrano e-paragon (PDF)" : "Pobierz e-paragon (PDF)"}
        </button>
      </div>
    </section>
  );
}

export function OrderDetailModal({ order, onOrderSynced, onClose }: OrderDetailModalProps) {
  const [cachedOrder, setCachedOrder] = useState<Order | null>(order);
  const [tracking, setTracking] = useState<DeliveryTrackingSnapshot | null>(null);
  const [receiptDownloaded, setReceiptDownloaded] = useState(false);

  const openId = order?.id ?? null;

  useEffect(() => {
    if (order) {
      setCachedOrder(order);
    }
  }, [order]);

  useEffect(() => {
    setReceiptDownloaded(false);
  }, [openId]);

  const activeOrder = order ?? cachedOrder;
  const isDelivery = activeOrder?.fulfillmentMode === "delivery";

  const handleDownloadReceipt = () => {
    if (!activeOrder) return;
    downloadOrderReceiptPdf(activeOrder);
    setReceiptDownloaded(true);
  };

  const activeOrderId = activeOrder?.id ?? null;
  const activeOrderMode = activeOrder?.fulfillmentMode ?? null;

  // Seed initial client snapshot immediately when opening a delivery order
  useEffect(() => {
    if (!activeOrder || activeOrderMode !== "delivery") {
      setTracking(null);
      return;
    }

    const storeLat = activeOrder.storeLat ?? 52.036;
    const storeLng = activeOrder.storeLng ?? 21.721;
    const deliveryLat = activeOrder.deliveryLat ?? storeLat + 0.005;
    const deliveryLng = activeOrder.deliveryLng ?? storeLng + 0.006;

    setTracking(
      computeDeliveryTrackingSnapshot({
        orderId: activeOrder.id,
        currentStatus: activeOrder.status,
        createdAtIso: activeOrder.createdAt,
        baseEtaMinutes: activeOrder.courierEtaMinutes ?? 25,
        storeName: formatStoreLocality(activeOrder.storeName),
        storeLat,
        storeLng,
        deliveryLat,
        deliveryLng,
        courierName: activeOrder.courierName,
        courierVehicle: activeOrder.courierVehicle,
      })
    );
    // Only seed once per opened delivery order ID; live ticks come from polling below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrderId, activeOrderMode]);

  const openOrderId = order?.id ?? null;
  const openOrderMode = order?.fulfillmentMode ?? null;

  // Live Uber Eats polling every 2s while delivery sheet is open
  useEffect(() => {
    if (!openOrderId || openOrderMode !== "delivery") return;

    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/orders/${openOrderId}/tracking`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          tracking?: DeliveryTrackingSnapshot;
          order?: Order;
        };
        if (cancelled) return;
        if (data.tracking) setTracking(data.tracking);
        if (data.order) {
          setCachedOrder(data.order);
          onOrderSynced?.(data.order);
        }
      } catch {
        // Keep last tracking frame if transient error occurs
      }
    };

    poll();
    const timer = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [openOrderId, openOrderMode, onOrderSynced]);

  const steps = isDelivery ? DELIVERY_STEPS : PICKUP_STEPS;
  const effectiveStatus = isDelivery && tracking ? tracking.status : activeOrder?.status ?? "paid";
  const currentIdx = steps.findIndex((s) => s.key === effectiveStatus);

  return (
    <BottomSheet
      isOpen={Boolean(order)}
      onClose={onClose}
      ariaLabel={activeOrder ? `Zamówienie ${activeOrder.orderNumber}` : "Szczegóły zamówienia"}
      panelClassName="rounded-t-[28px] bg-[#F5F6F8] max-h-[97%] border-t border-slate-200 shadow-[0_-12px_36px_rgba(15,23,42,0.18)]"
    >
      {(dragProps) =>
        activeOrder ? (
          isDelivery ? (
            /* UBER EATS-STYLE LIVE DELIVERY TRACKING VIEW */
            <>
              <div
                {...dragProps}
                className="bg-white px-4 pt-2.5 pb-2.5 border-b border-slate-200/80 shrink-0 select-none touch-none cursor-grab active:cursor-grabbing"
              >
                <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-2" />
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#E32629] tabular-nums">
                      Dostawa pod adres · {activeOrder.orderNumber}
                    </p>
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {activeOrder.deliveryAddressText ?? activeOrder.storeAddress}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Zamknij szczegóły zamówienia"
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto flex-1 min-h-0">
                {/* Hero Live Driver Route Map */}
                {tracking && (
                  <DeliveryTrackerMap
                    tracking={tracking}
                    storeLocality={formatStoreLocality(activeOrder.storeName)}
                    deliveryAddressText={
                      activeOrder.deliveryAddressText ?? activeOrder.storeAddress
                    }
                  />
                )}

                <div className="p-4 space-y-3.5">
                  {/* Delivery ETA, Status Headline & Segmented Progress Bar */}
                  <section className="rounded-2xl bg-white border border-slate-200/80 p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500">
                          {effectiveStatus === "delivered"
                            ? "Status dostawy"
                            : "Oczekiwany czas dostawy"}
                        </p>
                        <h3 className="text-base font-bold text-slate-900 leading-snug mt-0.5">
                          {tracking?.headline ?? "Śledzenie dostawy"}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {tracking?.subheadline ?? activeOrder.pickupSlot}
                        </p>
                      </div>

                      {effectiveStatus === "delivered" ? (
                        <span className="shrink-0 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700">
                          Na miejscu
                        </span>
                      ) : (
                        <div className="shrink-0 rounded-xl bg-[#EEF2FF] border border-[#1B3B8C]/15 px-3 py-2 text-center min-w-[78px]">
                          <span className="block text-[10px] font-semibold text-[#1B3B8C]">
                            Za ok.
                          </span>
                          <span className="block text-base font-extrabold text-[#1B3B8C] tabular-nums leading-tight mt-0.5">
                            {tracking?.etaMinutes ?? activeOrder.courierEtaMinutes ?? 25} min
                          </span>
                          <span className="block text-[10px] font-medium text-slate-500 tabular-nums mt-0.5">
                            {new Date(
                              Date.now() +
                                (tracking?.etaMinutes ?? activeOrder.courierEtaMinutes ?? 25) *
                                  60000
                            ).toLocaleTimeString("pl-PL", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* 4-Segment Live Bar */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {DELIVERY_STEPS.map((step, idx) => {
                        const isDone = idx < currentIdx || effectiveStatus === "delivered";
                        const isCurrent = idx === currentIdx && effectiveStatus !== "delivered";
                        return (
                          <div key={step.key} className="space-y-1">
                            <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isDone
                                    ? "w-full bg-emerald-600"
                                    : isCurrent
                                      ? "w-full bg-[#E32629] animate-pulse"
                                      : "w-0"
                                }`}
                              />
                            </div>
                            <span
                              className={`block text-[10px] font-semibold text-center ${
                                isDone || isCurrent ? "text-slate-900" : "text-slate-400"
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Delivery PIN or Contactless Door Drop */}
                  {activeOrder.leaveAtDoor ? (
                    <section className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">Dostawa bez kontaktu</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Kurier zostawi zakupy pod drzwiami (bez podawania PIN-u)
                        </p>
                      </div>
                      <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 shrink-0">
                        Pod drzwiami
                      </span>
                    </section>
                  ) : (
                    <section className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">PIN odbioru</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Podaj przy przekazaniu zakupów
                        </p>
                      </div>
                      <span className="rounded-xl bg-[#F5F6F8] border border-slate-200 px-3.5 py-1.5 font-mono text-lg font-bold tracking-[0.2em] text-slate-900 tabular-nums shrink-0">
                        {activeOrder.pickupPin}
                      </span>
                    </section>
                  )}

                  {/* Delivery Details Card */}
                  <section className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-2">
                    <div className="flex items-start gap-2.5 text-xs">
                      <MapPin className="w-4 h-4 text-[#E32629] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {activeOrder.deliveryAddressText ?? activeOrder.storeAddress}
                        </p>
                        <p className="text-slate-500 mt-0.5">
                          Realizacja ze sklepu {formatStoreLocality(activeOrder.storeName)}
                        </p>
                        {activeOrder.deliveryNotes && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            Uwagi: {activeOrder.deliveryNotes}
                          </p>
                        )}
                        {activeOrder.leaveAtDoor && (
                          <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                            Opcja: zostaw zakupy pod drzwiami
                          </p>
                        )}
                      </div>
                    </div>

                    {activeOrder.requiresAgeCheck && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-left flex items-start gap-2 text-[11px] text-amber-950">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          Zamówienie zawiera alkohol (18+). Kurier poprosi o dokument tożsamości.
                        </span>
                      </div>
                    )}
                  </section>

                  {/* Items & E-Paragon */}
                  <OrderReceiptSection
                    order={activeOrder}
                    onDownloadReceipt={handleDownloadReceipt}
                    downloaded={receiptDownloaded}
                  />
                </div>
              </div>
            </>
          ) : (
            /* EXISTING IN-STORE PICKUP PASS VIEW */
            <>
              <div
                {...dragProps}
                className="bg-[#1B3B8C] px-4 pt-2.5 pb-3.5 text-white shrink-0 select-none touch-none cursor-grab active:cursor-grabbing"
              >
                <div className="w-10 h-1 rounded-full bg-white/35 mx-auto mb-2.5" />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-medium text-white/75">Odbiór osobisty</p>
                    <h2 className="text-base font-bold tabular-nums">
                      Zamówienie {activeOrder.orderNumber}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Zamknij szczegóły zamówienia"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto flex-1 min-h-0">
                <section className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100">
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      {PICKUP_STEPS.map((step, idx) => {
                        const completed = idx <= currentIdx;
                        const active = idx === currentIdx;
                        return (
                          <div key={step.key} className="flex-1 flex flex-col items-center">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                                completed
                                  ? step.key === "ready" || step.key === "picked_up"
                                    ? "bg-emerald-600 text-white"
                                    : "bg-[#E32629] text-white"
                                  : "bg-slate-200 text-slate-500"
                              } ${active ? "ring-2 ring-offset-2 ring-slate-300" : ""}`}
                            >
                              {completed ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : idx + 1}
                            </div>
                            <span
                              className={`mt-1 text-[10px] font-semibold text-center ${
                                completed ? "text-slate-900" : "text-slate-400"
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {activeOrder.status === "ready" && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900 flex items-center gap-2">
                        <PackageCheck className="w-4 h-4 shrink-0 text-emerald-700" />
                        Zamówienie gotowe do odbioru. Podaj PIN odbioru lub numer zamówienia w sklepie.
                      </div>
                    )}
                    {activeOrder.status === "picked_up" && (
                      <div className="rounded-xl bg-[#F5F6F8] px-3 py-2 text-xs font-medium text-slate-700 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                        Zamówienie odebrane.
                      </div>
                    )}
                  </div>

                  <div className="p-4 flex flex-col items-center text-center">
                    <div className="w-full grid grid-cols-[112px_1fr] gap-2.5">
                      <div className="rounded-xl bg-[#F5F6F8] border border-slate-200 px-3 py-2.5">
                        <span className="text-[10px] font-medium text-slate-500 block">
                          PIN odbioru
                        </span>
                        <span className="font-mono text-xl font-bold tracking-[0.18em] text-slate-900 tabular-nums mt-0.5 block">
                          {activeOrder.pickupPin}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[#F5F6F8] border border-slate-200 px-3 py-2.5 flex flex-col justify-center min-w-0">
                        <span className="text-[10px] font-medium text-slate-500 block">
                          Okno odbioru
                        </span>
                        <span className="text-xs font-semibold text-slate-900 inline-flex items-center justify-center gap-1 mt-1 tabular-nums leading-snug">
                          <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>{activeOrder.pickupSlot}</span>
                        </span>
                      </div>
                    </div>

                    {activeOrder.requiresAgeCheck && (
                      <div className="mt-3 w-full rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-left flex items-start gap-2 text-[11px] text-amber-950">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          Zamówienie zawiera alkohol (18+). Przy odbiorze okaż dokument tożsamości.
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <StoreIcon className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                      <div className="text-xs">
                        <p className="font-semibold text-slate-900">{activeOrder.storeName}</p>
                        <p className="text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          {activeOrder.storeAddress}
                        </p>
                      </div>
                    </div>
                    <GoogleStoreMap
                      storeName={activeOrder.storeName}
                      address={activeOrder.storeAddress}
                      lat={activeOrder.storeLat ?? undefined}
                      lng={activeOrder.storeLng ?? undefined}
                      heightClass="h-36"
                    />
                  </div>
                </section>

                <OrderReceiptSection
                  order={activeOrder}
                  onDownloadReceipt={handleDownloadReceipt}
                  downloaded={receiptDownloaded}
                />
              </div>
            </>
          )
        ) : null
      }
    </BottomSheet>
  );
}
