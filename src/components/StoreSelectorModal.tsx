"use client";

import React, { useEffect, useState } from "react";
import { Check, MapPin, X } from "lucide-react";
import { formatStoreLocality } from "@/lib/format";
import { Store } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { GoogleStoreMap } from "./GoogleStoreMap";

interface StoreSelectorModalProps {
  isOpen: boolean;
  stores: Store[];
  selectedStoreId: string;
  onSelect: (storeId: string) => void;
  onClose: () => void;
}

export function StoreSelectorModal({
  isOpen,
  stores,
  selectedStoreId,
  onSelect,
  onClose,
}: StoreSelectorModalProps) {
  const [previewStoreId, setPreviewStoreId] = useState(selectedStoreId);

  useEffect(() => {
    if (isOpen) {
      setPreviewStoreId(selectedStoreId);
    }
  }, [isOpen, selectedStoreId]);

  const previewStore = stores.find((s) => s.id === previewStoreId) ?? stores[0];

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Wybierz sklep do odbioru"
      zIndexClass="z-[60]"
      panelClassName="rounded-t-[28px] bg-[#F5F6F8] max-h-[94%] border-t border-slate-200 shadow-[0_-12px_36px_rgba(15,23,42,0.18)]"
    >
      {(dragProps) => (
        <>
          <div
            {...dragProps}
            className="px-4 pt-2.5 pb-3.5 bg-white border-b border-slate-200 shrink-0 select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-2.5" />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Lokalizacje sklepów</p>
                <h2 className="text-base font-bold text-slate-900">Wybierz sklep do odbioru</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij wybór sklepu"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-0">
          {/* Interactive Google Map for the previewed store */}
          <GoogleStoreMap
            storeName={previewStore.name}
            address={`${previewStore.address}, ${previewStore.city}`}
            lat={previewStore.lat}
            lng={previewStore.lng}
            heightClass="h-44"
          />

          {/* Grouped Store List */}
          <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {stores.map((store) => {
              const isPreview = store.id === previewStore.id;
              const isCurrent = store.id === selectedStoreId;
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => setPreviewStoreId(store.id)}
                  className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                    isPreview ? "bg-[#FFF5F5]" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <MapPin
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isPreview ? "text-[#E32629]" : "text-slate-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-slate-900">
                          {store.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {store.address}, {store.city}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                          <span className="font-semibold text-emerald-700">
                            Odbiór ~{store.prepMinutes} min
                          </span>{" "}
                          · {store.distanceKm.toFixed(1).replace(".", ",")} km · {store.openHours}
                          {isCurrent ? " · Obecny" : ""}
                        </p>
                      </div>
                    </div>
                    {isPreview && (
                      <span className="w-6 h-6 rounded-full bg-[#E32629] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

          <div className="bg-white border-t border-slate-200 p-4 shrink-0">
            <button
              type="button"
              onClick={() => onSelect(previewStore.id)}
              className="w-full h-12 px-4 rounded-xl bg-[#E32629] hover:bg-[#c41c1f] text-white font-bold text-sm transition-colors cursor-pointer truncate"
            >
              Wybierz: {formatStoreLocality(previewStore.name)}
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
