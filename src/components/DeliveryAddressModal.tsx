"use client";

import React, { useEffect, useState } from "react";
import { Check, MapPin, Plus, Trash2, Truck, X } from "lucide-react";
import { formatStoreLocality } from "@/lib/format";
import { DeliveryAddress, Store } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { GoogleStoreMap } from "./GoogleStoreMap";

interface DeliveryAddressModalProps {
  isOpen: boolean;
  addresses: DeliveryAddress[];
  stores: Store[];
  selectedAddressId: string | null;
  onSelect: (addressId: string) => void;
  onAddressesUpdated: (addresses: DeliveryAddress[], selectedAddressId: string) => void;
  onClose: () => void;
}

export function DeliveryAddressModal({
  isOpen,
  addresses,
  stores,
  selectedAddressId,
  onSelect,
  onAddressesUpdated,
  onClose,
}: DeliveryAddressModalProps) {
  const [previewId, setPreviewId] = useState<string>(selectedAddressId ?? addresses[0]?.id ?? "");
  const [addingNew, setAddingNew] = useState(false);
  const [label, setLabel] = useState("Dom");
  const [street, setStreet] = useState("");
  const [postalCode, setPostalCode] = useState("05-334");
  const [city, setCity] = useState("Wielgolas");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPreviewId(selectedAddressId ?? addresses[0]?.id ?? "");
      setAddingNew(false);
      setError(null);
    }
  }, [isOpen, selectedAddressId, addresses]);

  const previewAddr = addresses.find((a) => a.id === previewId) ?? addresses[0];
  const storeMap = new Map(stores.map((s) => [s.id, s]));

  const estimateEta = (addr: DeliveryAddress) => {
    const store = storeMap.get(addr.nearestStoreId);
    const prep = store?.prepMinutes ?? 15;
    return Math.max(25, prep + Math.round(addr.distanceKm * 6));
  };

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!street.trim() || !city.trim()) {
      setError("Podaj ulicę z numerem oraz miejscowość.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          street,
          postalCode,
          city,
          notes,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        addresses?: DeliveryAddress[];
        profile?: { selectedDeliveryAddressId?: string | null };
      };
      if (!res.ok || !data.addresses || !data.profile?.selectedDeliveryAddressId) {
        setError(data.error ?? "Nie udało się zapisać adresu.");
        return;
      }
      onAddressesUpdated(data.addresses, data.profile.selectedDeliveryAddressId);
      setStreet("");
      setNotes("");
      setAddingNew(false);
    } catch {
      setError("Błąd połączenia podczas zapisywania adresu.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addressId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (addresses.length <= 1) return;
    try {
      const res = await fetch("/api/profile/addresses", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addressId }),
      });
      const data = (await res.json()) as {
        addresses?: DeliveryAddress[];
        profile?: { selectedDeliveryAddressId?: string | null };
      };
      if (res.ok && data.addresses) {
        const nextId = data.profile?.selectedDeliveryAddressId ?? data.addresses[0]?.id ?? "";
        onAddressesUpdated(data.addresses, nextId);
      }
    } catch {
      // Ignore transient error
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Adres dostawy"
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
                <p className="text-[11px] font-medium text-slate-500">Dostawa zakupów</p>
                <h2 className="text-base font-bold text-slate-900">Wybierz adres dostawy</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij wybór adresu"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-0">
            {previewAddr && !addingNew && (
              <GoogleStoreMap
                storeName={`${previewAddr.label}: ${previewAddr.street}`}
                address={`${previewAddr.street}, ${previewAddr.postalCode} ${previewAddr.city}`}
                lat={previewAddr.lat}
                lng={previewAddr.lng}
                heightClass="h-40"
              />
            )}

            {/* Saved Addresses */}
            <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
              {addresses.map((addr) => {
                const isPreview = previewAddr?.id === addr.id;
                const nearestStore = storeMap.get(addr.nearestStoreId);
                const eta = estimateEta(addr);
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setPreviewId(addr.id);
                      setAddingNew(false);
                    }}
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
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-sm text-slate-900">{addr.label}</h3>
                            {addr.id === selectedAddressId && (
                              <span className="text-[10px] font-semibold text-[#1B3B8C] bg-blue-50 px-1.5 py-0.5 rounded">
                                Aktywny
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5">
                            {addr.street}, {addr.postalCode} {addr.city}
                          </p>
                          {addr.notes && (
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {addr.notes}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500 mt-1 tabular-nums flex items-center gap-1">
                            <Truck className="w-3 h-3 text-emerald-700 shrink-0" />
                            <span className="font-semibold text-emerald-700">
                              Dostawa ~{eta} min
                            </span>
                            {nearestStore && (
                              <span>· ze sklepu {formatStoreLocality(nearestStore.name)}</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {addresses.length > 1 && (
                          <span
                            role="button"
                            tabIndex={0}
                            aria-label={`Usuń adres ${addr.label}`}
                            onClick={(e) => handleDelete(addr.id, e)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                handleDelete(addr.id, e as unknown as React.MouseEvent);
                              }
                            }}
                            className="p-1.5 rounded-full text-slate-400 hover:text-[#E32629] hover:bg-slate-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {isPreview && (
                          <span className="w-6 h-6 rounded-full bg-[#E32629] text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Add New Address Form or Trigger */}
            {!addingNew ? (
              <button
                type="button"
                onClick={() => setAddingNew(true)}
                className="w-full py-2.5 px-3.5 rounded-2xl bg-white border border-slate-300 hover:border-[#1B3B8C] text-xs font-semibold text-[#1B3B8C] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Dodaj nowy adres dostawy
              </button>
            ) : (
              <form
                onSubmit={handleSaveNew}
                className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900">Nowy adres dostawy</h3>
                  <button
                    type="button"
                    onClick={() => setAddingNew(false)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Anuluj
                  </button>
                </div>

                <div className="flex gap-1.5">
                  {["Dom", "Praca", "Inny"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLabel(preset)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        label === preset
                          ? "border-[#1B3B8C] bg-[#1B3B8C] text-white"
                          : "border-slate-200 bg-[#F5F6F8] text-slate-700"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Ulica i numer (np. ul. Polna 8/2)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1B3B8C]"
                  />
                  <div className="grid grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="05-334"
                      className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1B3B8C] tabular-nums"
                    />
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Miejscowość"
                      className="col-span-3 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1B3B8C]"
                    />
                  </div>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Wskazówki dla kuriera (np. kod 12#, piętro 2)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1B3B8C]"
                  />
                </div>

                {error && <p className="text-[11px] font-semibold text-[#E32629]">{error}</p>}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full h-11 px-4 rounded-xl bg-[#1B3B8C] hover:bg-[#162f72] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {saving ? "Zapisuję adres..." : "Zapisz i użyj adresu"}
                </button>
              </form>
            )}
          </div>

          {!addingNew && previewAddr && (
            <div className="bg-white border-t border-slate-200 p-4 shrink-0">
              <button
                type="button"
                onClick={() => onSelect(previewAddr.id)}
                className="w-full h-12 px-4 rounded-xl bg-[#E32629] hover:bg-[#c41c1f] text-white font-bold text-sm transition-colors cursor-pointer truncate"
              >
                Dostarcz tutaj · {previewAddr.label} ({previewAddr.city})
              </button>
            </div>
          )}
        </>
      )}
    </BottomSheet>
  );
}
