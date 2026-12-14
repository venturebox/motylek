"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type LType from "leaflet";
import { computeCompletedRoutePoints } from "@/lib/tracking";
import type { DeliveryTrackingSnapshot, TrackingPoint } from "@/lib/types";

interface DeliveryTrackerMapProps {
  tracking: DeliveryTrackingSnapshot;
  storeLocality: string;
  deliveryAddressText: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildCourierIconHtml(label: string): string {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-72%);pointer-events:none;">
      <span data-eta="true" style="margin-bottom:3px;padding:2px 7px;border-radius:9999px;background:#0f172a;color:#ffffff;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.28);font-variant-numeric:tabular-nums;">
        ${escapeHtml(label)}
      </span>
      <div style="width:34px;height:34px;border-radius:9999px;background:#1B3B8C;border:2.5px solid #ffffff;box-shadow:0 4px 10px rgba(27,59,140,0.38);display:flex;align-items:center;justify-content:center;color:#ffffff;">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="18.5" cy="17.5" r="3.5"/>
          <circle cx="5.5" cy="17.5" r="3.5"/>
          <circle cx="15" cy="5" r="1"/>
          <path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
        </svg>
      </div>
    </div>
  `;
}

function buildStoreIconHtml(locality: string): string {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);pointer-events:none;">
      <div style="width:28px;height:28px;border-radius:9999px;background:#ffffff;border:2.5px solid #1B3B8C;box-shadow:0 2px 6px rgba(15,23,42,0.22);display:flex;align-items:center;justify-content:center;color:#1B3B8C;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/>
          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
          <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/>
          <path d="M2 7h20"/>
        </svg>
      </div>
      <span style="margin-top:3px;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,0.95);border:1px solid #cbd5e1;color:#0f172a;font-size:9px;font-weight:700;white-space:nowrap;box-shadow:0 1px 2px rgba(15,23,42,0.08);">
        ${escapeHtml(locality)}
      </span>
    </div>
  `;
}

function buildDestIconHtml(): string {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);pointer-events:none;">
      <div style="width:28px;height:28px;border-radius:9999px;background:#E32629;border:2.5px solid #ffffff;box-shadow:0 3px 8px rgba(227,38,41,0.35);display:flex;align-items:center;justify-content:center;color:#ffffff;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/>
          <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
        </svg>
      </div>
      <span style="margin-top:3px;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,0.95);border:1px solid #cbd5e1;color:#0f172a;font-size:9px;font-weight:700;white-space:nowrap;box-shadow:0 1px 2px rgba(15,23,42,0.08);">
        Twój adres
      </span>
    </div>
  `;
}

/**
 * Interactive OpenStreetMap (Leaflet) delivery tracking map with real OSRM
 * street-following route geometry, store & destination pins, and gliding courier marker.
 */
export function DeliveryTrackerMap({
  tracking,
  storeLocality,
  deliveryAddressText,
}: DeliveryTrackerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const remainingLineRef = useRef<LType.Polyline | null>(null);
  const completedLineRef = useRef<LType.Polyline | null>(null);
  const courierMarkerRef = useRef<LType.Marker | null>(null);
  const fittedRef = useRef(false);

  const [clientOsrmRoute, setClientOsrmRoute] = useState<TrackingPoint[] | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // If server fallback route is coarse (<= 4 points), resolve real road geometry client-side via OSRM
  useEffect(() => {
    if (tracking.routePoints.length > 4) {
      setClientOsrmRoute(null);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    fetch(
      `https://router.project-osrm.org/route/v1/driving/${tracking.storeLng},${tracking.storeLat};${tracking.deliveryLng},${tracking.deliveryLat}?overview=full&geometries=geojson`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            routes?: { geometry?: { coordinates?: [number, number][] } }[];
          } | null
        ) => {
          if (cancelled) return;
          const coords = data?.routes?.[0]?.geometry?.coordinates;
          if (coords && coords.length >= 2) {
            setClientOsrmRoute(coords.map(([lng, lat]) => ({ lat, lng })));
            fittedRef.current = false;
          }
        }
      )
      .catch(() => {
        // Keep server/geometric fallback if OSRM is unreachable
      })
      .finally(() => {
        clearTimeout(timer);
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    tracking.orderId,
    tracking.routePoints.length,
    tracking.storeLat,
    tracking.storeLng,
    tracking.deliveryLat,
    tracking.deliveryLng,
  ]);

  const effectiveRoute = useMemo(() => {
    return clientOsrmRoute && clientOsrmRoute.length >= 2
      ? clientOsrmRoute
      : tracking.routePoints;
  }, [clientOsrmRoute, tracking.routePoints]);

  const completedRoute = useMemo(
    () => computeCompletedRoutePoints(effectiveRoute, tracking.progress),
    [effectiveRoute, tracking.progress]
  );

  const courierPos = useMemo(() => {
    if (completedRoute.length > 0) {
      return completedRoute[completedRoute.length - 1];
    }
    return { lat: tracking.courierLat, lng: tracking.courierLng };
  }, [completedRoute, tracking.courierLat, tracking.courierLng]);

  // Initialize Leaflet map once
  useEffect(() => {
    let mounted = true;
    fittedRef.current = false;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (!mounted || !containerRef.current) return;

      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        zoomControl: false,
        attributionControl: true,
      }).setView([tracking.storeLat, tracking.storeLng], 14);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);

      remainingLineRef.current = L.polyline([], {
        color: "#64748B",
        weight: 4,
        dashArray: "7 7",
        opacity: 0.8,
      }).addTo(map);

      completedLineRef.current = L.polyline([], {
        color: "#1B3B8C",
        weight: 5,
        opacity: 0.95,
      }).addTo(map);

      L.marker([tracking.storeLat, tracking.storeLng], {
        icon: L.divIcon({
          className: "",
          html: buildStoreIconHtml(storeLocality),
          iconSize: [0, 0],
        }),
        interactive: false,
      }).addTo(map);

      L.marker([tracking.deliveryLat, tracking.deliveryLng], {
        icon: L.divIcon({
          className: "",
          html: buildDestIconHtml(),
          iconSize: [0, 0],
        }),
        interactive: false,
      }).addTo(map);

      courierMarkerRef.current = L.marker([courierPos.lat, courierPos.lng], {
        icon: L.divIcon({
          className: "motylek-courier-pin",
          html: buildCourierIconHtml("Oczekuje"),
          iconSize: [0, 0],
        }),
        interactive: false,
        zIndexOffset: 500,
      }).addTo(map);

      mapRef.current = map;
      setMapReady(true);
      setTimeout(() => {
        mapRef.current?.invalidateSize();
      }, 360);
    }

    init();

    return () => {
      mounted = false;
      setMapReady(false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      remainingLineRef.current = null;
      completedLineRef.current = null;
      courierMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracking.orderId]);

  // Update polylines, bounds, and courier marker on every live tick
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    const fullLatLngs = effectiveRoute.map((p) => [p.lat, p.lng] as [number, number]);
    const doneLatLngs = completedRoute.map((p) => [p.lat, p.lng] as [number, number]);

    remainingLineRef.current?.setLatLngs(fullLatLngs);
    completedLineRef.current?.setLatLngs(tracking.progress > 0 ? doneLatLngs : []);

    if (!fittedRef.current && fullLatLngs.length >= 2) {
      map.fitBounds(L.latLngBounds(fullLatLngs), {
        padding: [34, 34],
        maxZoom: 16,
      });
      fittedRef.current = true;
    }

    const courierMarker = courierMarkerRef.current;
    if (courierMarker) {
      if (tracking.status === "delivered") {
        courierMarker.setOpacity(0);
      } else {
        courierMarker.setOpacity(1);
        courierMarker.setLatLng([courierPos.lat, courierPos.lng]);
        const label =
          tracking.status === "in_delivery"
            ? `~${tracking.etaMinutes} min`
            : tracking.status === "preparing"
              ? "W sklepie"
              : "Oczekuje";
        const etaEl = courierMarker.getElement()?.querySelector("[data-eta='true']");
        if (etaEl) {
          etaEl.textContent = label;
        }
      }
    }
  }, [
    mapReady,
    effectiveRoute,
    completedRoute,
    courierPos.lat,
    courierPos.lng,
    tracking.progress,
    tracking.status,
    tracking.etaMinutes,
  ]);

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    `${tracking.storeLat},${tracking.storeLng}`
  )}&destination=${encodeURIComponent(`${tracking.deliveryLat},${tracking.deliveryLng}`)}`;

  return (
    <div
      className="relative w-full h-56 bg-[#EDF1F6] overflow-hidden select-none border-b border-slate-200/80"
      aria-label={`Mapa OpenStreetMap dostawy do ${deliveryAddressText}`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left Live Status Chip */}
      <div className="absolute top-3 left-3 z-[400] inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-slate-200/80 px-2.5 py-1 shadow-xs pointer-events-none">
        <span
          className={`w-2 h-2 rounded-full ${
            tracking.status === "delivered"
              ? "bg-emerald-500"
              : tracking.status === "in_delivery"
                ? "bg-[#E32629] animate-pulse"
                : "bg-[#1B3B8C]"
          }`}
        />
        <span className="text-[11px] font-bold text-slate-900 tabular-nums">
          {tracking.status === "delivered"
            ? "Dostarczono"
            : tracking.status === "in_delivery"
              ? `Przyjazd za ~${tracking.etaMinutes} min`
              : `Szacowany czas: ~${tracking.etaMinutes} min`}
        </span>
      </div>

      {/* Bottom-Left External Google Maps Directions Link */}
      <a
        href={directionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute bottom-2.5 left-3 z-[400] inline-flex items-center gap-1 rounded-full bg-white/95 hover:bg-white border border-slate-200/80 px-2.5 py-1 text-[10px] font-semibold text-[#1B3B8C] shadow-xs"
      >
        Trasa w Google Maps
        <ExternalLink className="w-3 h-3" />
      </a>
    </div>
  );
}
