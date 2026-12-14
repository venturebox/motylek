"use client";

import React from "react";
import { ExternalLink, MapPin } from "lucide-react";

interface GoogleStoreMapProps {
  storeName: string;
  address: string;
  lat?: number;
  lng?: number;
  heightClass?: string;
}

export function GoogleStoreMap({
  storeName,
  address,
  lat,
  lng,
  heightClass = "h-44",
}: GoogleStoreMapProps) {
  const query = `${address}`;
  const coordsQuery = lat !== undefined && lng !== undefined ? `${lat},${lng}` : query;
  const embedSrc = `https://maps.google.com/maps?q=${encodeURIComponent(
    query
  )}&ll=${encodeURIComponent(coordsQuery)}&t=m&z=15&ie=UTF8&iwloc=&output=embed`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    query
  )}`;

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white overflow-hidden isolate">
      <div className={`relative w-full ${heightClass} bg-slate-100 overflow-hidden`}>
        <iframe
          key={embedSrc}
          src={embedSrc}
          title={`Mapa Google — ${storeName}`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="w-full h-full border-0"
          allowFullScreen
        />
      </div>
      <div className="px-3 py-2 bg-[#F5F6F8] border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-600 font-medium truncate flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-[#E32629] shrink-0" />
          <span className="truncate">{address}</span>
        </span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 font-semibold text-[#1B3B8C] hover:underline inline-flex items-center gap-1"
        >
          Wyznacz trasę
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}
