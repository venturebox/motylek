import type { DeliveryTrackingSnapshot, OrderStatus, TrackingPoint } from "./types";

export const PAID_PHASE_END_SEC = 5;
export const PREPARING_PHASE_END_SEC = 12;
export const DELIVERY_PHASE_END_SEC = 45;

export function buildStreetRouteWaypoints(
  storeLat: number,
  storeLng: number,
  deliveryLat: number,
  deliveryLng: number
): TrackingPoint[] {
  const dLat = deliveryLat - storeLat;
  const dLng = deliveryLng - storeLng;
  return [
    { lat: storeLat, lng: storeLng },
    { lat: storeLat + dLat * 0.35, lng: storeLng + dLng * 0.12 },
    { lat: storeLat + dLat * 0.68, lng: storeLng + dLng * 0.78 },
    { lat: deliveryLat, lng: deliveryLng },
  ];
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeSegmentLengths(points: TrackingPoint[]): { segLengths: number[]; totalKm: number } {
  const segLengths: number[] = [];
  let totalKm = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = haversineKm(
      points[i].lat,
      points[i].lng,
      points[i + 1].lat,
      points[i + 1].lng
    );
    segLengths.push(len);
    totalKm += len;
  }
  return { segLengths, totalKm };
}

export function computeCompletedRoutePoints(
  points: TrackingPoint[],
  progress: number
): TrackingPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1 || progress <= 0) return [points[0]];
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped >= 1) return points;

  const { segLengths, totalKm } = computeSegmentLengths(points);
  if (totalKm <= 0) return [points[0]];

  const targetKm = clamped * totalKm;
  let coveredKm = 0;
  const completed: TrackingPoint[] = [points[0]];

  for (let i = 0; i < segLengths.length; i++) {
    const segKm = segLengths[i];
    if (coveredKm + segKm >= targetKm) {
      const localT = segKm > 0 ? (targetKm - coveredKm) / segKm : 0;
      const p0 = points[i];
      const p1 = points[i + 1];
      completed.push({
        lat: p0.lat + (p1.lat - p0.lat) * localT,
        lng: p0.lng + (p1.lng - p0.lng) * localT,
      });
      break;
    }
    coveredKm += segKm;
    completed.push(points[i + 1]);
  }
  return completed;
}

function interpolateRoute(
  points: TrackingPoint[],
  progress: number
): { lat: number; lng: number; headingDeg: number } {
  const clamped = Math.max(0, Math.min(1, progress));
  if (points.length < 2) {
    return { lat: points[0]?.lat ?? 0, lng: points[0]?.lng ?? 0, headingDeg: 0 };
  }

  const { segLengths, totalKm } = computeSegmentLengths(points);
  if (totalKm <= 0) {
    return { lat: points[0].lat, lng: points[0].lng, headingDeg: 0 };
  }

  const targetKm = clamped * totalKm;
  let coveredKm = 0;

  for (let i = 0; i < segLengths.length; i++) {
    const segKm = segLengths[i];
    if (coveredKm + segKm >= targetKm || i === segLengths.length - 1) {
      const localT = segKm > 0 ? Math.min(1, Math.max(0, (targetKm - coveredKm) / segKm)) : 0;
      const p0 = points[i];
      const p1 = points[i + 1];
      const lat = p0.lat + (p1.lat - p0.lat) * localT;
      const lng = p0.lng + (p1.lng - p0.lng) * localT;
      const dx = p1.lng - p0.lng;
      const dy = -(p1.lat - p0.lat);
      const headingDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
      return { lat, lng, headingDeg };
    }
    coveredKm += segKm;
  }

  const last = points[points.length - 1];
  return { lat: last.lat, lng: last.lng, headingDeg: 0 };
}

/**
 * Computes deterministic Uber Eats-style delivery progress, courier coordinates,
 * dynamic ETA, and remaining distance from order timestamps and street route points.
 */
export function computeDeliveryTrackingSnapshot(params: {
  orderId: string;
  currentStatus: OrderStatus;
  createdAtIso: string;
  nowMs?: number;
  baseEtaMinutes?: number | null;
  storeName: string;
  storeLat: number;
  storeLng: number;
  deliveryLat: number;
  deliveryLng: number;
  routePoints?: TrackingPoint[] | null;
  courierName?: string | null;
  courierVehicle?: string | null;
}): DeliveryTrackingSnapshot {
  const nowMs = params.nowMs ?? Date.now();
  const createdMs = Date.parse(params.createdAtIso);
  const elapsedSec = Number.isFinite(createdMs)
    ? Math.max(0, (nowMs - createdMs) / 1000)
    : DELIVERY_PHASE_END_SEC;

  const baseEta = Math.max(8, params.baseEtaMinutes ?? 25);
  const routePoints =
    params.routePoints && params.routePoints.length >= 2
      ? params.routePoints
      : buildStreetRouteWaypoints(
          params.storeLat,
          params.storeLng,
          params.deliveryLat,
          params.deliveryLng
        );
  const totalRouteKm = Math.max(0.6, computeSegmentLengths(routePoints).totalKm);

  let status: OrderStatus = params.currentStatus;
  let progress = 0;

  if (params.currentStatus === "delivered") {
    status = "delivered";
    progress = 1;
  } else if (elapsedSec < PAID_PHASE_END_SEC) {
    status = "paid";
    progress = 0;
  } else if (elapsedSec < PREPARING_PHASE_END_SEC) {
    status = "preparing";
    progress = 0;
  } else if (elapsedSec < DELIVERY_PHASE_END_SEC) {
    status = "in_delivery";
    progress = Math.min(
      0.98,
      Math.max(0.05, (elapsedSec - PREPARING_PHASE_END_SEC) / (DELIVERY_PHASE_END_SEC - PREPARING_PHASE_END_SEC))
    );
  } else {
    status = "delivered";
    progress = 1;
  }

  const pos = interpolateRoute(routePoints, progress);
  const distanceRemainingKm =
    status === "delivered"
      ? 0
      : Number(Math.max(0.1, totalRouteKm * (1 - progress)).toFixed(1));

  const etaMinutes =
    status === "delivered"
      ? 0
      : status === "in_delivery"
        ? Math.max(1, Math.round(baseEta * (1 - progress)))
        : baseEta;

  const courierName = null;
  const courierVehicle = null;
  const courierRating = null;

  let headline = "Sklep potwierdza zamówienie";
  let subheadline = `${params.storeName} wkrótce rozpocznie kompletowanie`;

  if (status === "preparing") {
    headline = "Pakujemy Twoje zakupy";
    subheadline = `Zamówienie jest kompletowane w sklepie ${params.storeName}`;
  } else if (status === "in_delivery") {
    headline = "Dostawa jest w drodze";
    subheadline = `Pozostało ok. ${etaMinutes} min · ${distanceRemainingKm.toFixed(1).replace(".", ",")} km`;
  } else if (status === "delivered") {
    headline = "Zamówienie dostarczone";
    subheadline = "Dziękujemy za zakupy w Motylek Market";
  }

  return {
    orderId: params.orderId,
    status,
    progress,
    etaMinutes,
    distanceRemainingKm,
    storeLat: params.storeLat,
    storeLng: params.storeLng,
    deliveryLat: params.deliveryLat,
    deliveryLng: params.deliveryLng,
    routePoints,
    courierLat: pos.lat,
    courierLng: pos.lng,
    headingDeg: pos.headingDeg,
    courierName,
    courierVehicle,
    courierRating,
    headline,
    subheadline,
  };
}
