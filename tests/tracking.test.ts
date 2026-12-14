import assert from "node:assert/strict";
import test from "node:test";
import {
  computeCompletedRoutePoints,
  computeDeliveryTrackingSnapshot,
} from "../src/lib/tracking.ts";

test("advances delivery phases and courier coordinates over elapsed time", () => {
  const createdAt = "2026-12-14T12:00:00.000Z";
  const baseMs = Date.parse(createdAt);

  const paid = computeDeliveryTrackingSnapshot({
    orderId: "ord-1",
    currentStatus: "paid",
    createdAtIso: createdAt,
    nowMs: baseMs + 2000,
    baseEtaMinutes: 25,
    storeName: "Wielgolas",
    storeLat: 52.036,
    storeLng: 21.721,
    deliveryLat: 52.041,
    deliveryLng: 21.727,
  });
  assert.equal(paid.status, "paid");
  assert.equal(paid.progress, 0);
  assert.equal(paid.courierName, null);

  const preparing = computeDeliveryTrackingSnapshot({
    orderId: "ord-1",
    currentStatus: "paid",
    createdAtIso: createdAt,
    nowMs: baseMs + 8000,
    baseEtaMinutes: 25,
    storeName: "Wielgolas",
    storeLat: 52.036,
    storeLng: 21.721,
    deliveryLat: 52.041,
    deliveryLng: 21.727,
  });
  assert.equal(preparing.status, "preparing");
  assert.equal(preparing.courierName, null);
  assert.equal(preparing.headline, "Pakujemy Twoje zakupy");

  const driving = computeDeliveryTrackingSnapshot({
    orderId: "ord-1",
    currentStatus: "preparing",
    createdAtIso: createdAt,
    nowMs: baseMs + 28000,
    baseEtaMinutes: 25,
    storeName: "Wielgolas",
    storeLat: 52.036,
    storeLng: 21.721,
    deliveryLat: 52.041,
    deliveryLng: 21.727,
  });
  assert.equal(driving.status, "in_delivery");
  assert.ok(driving.progress > 0.3 && driving.progress < 0.7);
  assert.ok(driving.courierLat > 52.036 && driving.courierLat < 52.041);
  assert.ok(driving.etaMinutes < 25 && driving.etaMinutes > 0);

  const delivered = computeDeliveryTrackingSnapshot({
    orderId: "ord-1",
    currentStatus: "in_delivery",
    createdAtIso: createdAt,
    nowMs: baseMs + 50000,
    baseEtaMinutes: 25,
    storeName: "Wielgolas",
    storeLat: 52.036,
    storeLng: 21.721,
    deliveryLat: 52.041,
    deliveryLng: 21.727,
  });
  assert.equal(delivered.status, "delivered");
  assert.equal(delivered.progress, 1);
  assert.equal(delivered.etaMinutes, 0);
});

test("interpolates along custom street geometry by arc length", () => {
  const customRoad = [
    { lat: 52.036, lng: 21.721 },
    { lat: 52.038, lng: 21.721 },
    { lat: 52.038, lng: 21.727 },
    { lat: 52.041, lng: 21.727 },
  ];
  const snap = computeDeliveryTrackingSnapshot({
    orderId: "ord-2",
    currentStatus: "in_delivery",
    createdAtIso: "2026-12-14T12:00:00.000Z",
    nowMs: Date.parse("2026-12-14T12:00:28.500Z"),
    baseEtaMinutes: 25,
    storeName: "Wielgolas",
    storeLat: 52.036,
    storeLng: 21.721,
    deliveryLat: 52.041,
    deliveryLng: 21.727,
    routePoints: customRoad,
  });
  assert.equal(snap.routePoints.length, 4);
  const completed = computeCompletedRoutePoints(customRoad, snap.progress);
  assert.ok(completed.length >= 2);
  assert.deepEqual(completed[0], customRoad[0]);
});
