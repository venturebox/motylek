"use client";

import React from "react";
import { X } from "lucide-react";
import { UserProfile } from "@/lib/types";
import { BarcodeView } from "./BarcodeView";
import { BottomSheet } from "./BottomSheet";
import { ButterflyIcon } from "./MotylekLogo";
import { QrCodeView } from "./QrCodeView";

interface LoyaltyCardModalProps {
  isOpen: boolean;
  profile: UserProfile;
  onClose: () => void;
}

export function LoyaltyCardModal({
  isOpen,
  profile,
  onClose,
}: LoyaltyCardModalProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Karta Motylek"
      panelClassName="rounded-t-[28px] bg-white max-h-[92%] border-t border-slate-200/80 shadow-[0_-12px_36px_rgba(15,23,42,0.16)]"
    >
      {(dragProps) => (
        <>
          {/* Drag Handle + Light Pass Header */}
          <div
            {...dragProps}
            className="px-4 pt-2.5 pb-3 shrink-0 select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3" />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#F5F6F8] border border-slate-200/70 flex items-center justify-center shrink-0">
                  <ButterflyIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900 leading-tight truncate">
                    Karta Motylek
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    Pokaż przy kasie
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7DB] border border-[#F7C631]/60 px-2.5 py-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E32629]" />
                  <span className="text-xs font-bold text-slate-900 tabular-nums">
                    {profile.pointsBalance} pkt
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Zamknij kartę Motylek"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Pass Ticket Body */}
          <div className="px-4 pb-4 overflow-y-auto flex-1 min-h-0">
            <div className="rounded-2xl bg-[#F6F8FB] border border-slate-200/80 overflow-hidden">
              <div className="px-4 pt-5 pb-4 flex flex-col items-center">
                <div className="rounded-2xl bg-white p-3 border border-slate-200/70">
                  <QrCodeView
                    value={profile.qrCodeValue}
                    size={168}
                    className="!border-0 !shadow-none !p-0 !rounded-lg"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 mx-4" />

              <div className="px-4 pt-3 pb-4 flex flex-col items-center">
                <div className="w-full rounded-xl bg-white border border-slate-200/70 px-3.5 py-2.5">
                  <BarcodeView
                    value={profile.cardNumber}
                    className="!border-0 !bg-transparent !px-0 !py-0 !rounded-none"
                  />
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500 text-center tabular-nums">
                  1 zł = 10 pkt · aktywne kupony naliczą się automatycznie
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
            >
              Schowaj
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
