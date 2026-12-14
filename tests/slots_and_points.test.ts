import assert from "node:assert/strict";
import test from "node:test";
import { getAvailableCouponPoints } from "../src/lib/pricing.ts";
import {
  getAvailableTodaySlots,
  getTomorrowSlots,
  isTodayExpressAvailable,
} from "../src/lib/slots.ts";

test("computes reserved and available coupon points excluding redeemed coupons", () => {
  const { reservedPoints, availablePoints } = getAvailableCouponPoints(420, [
    { pointsCost: 0, isActive: true, isRedeemed: false },
    { pointsCost: 250, isActive: true, isRedeemed: false },
    { pointsCost: 350, isActive: false, isRedeemed: false },
    { pointsCost: 150, isActive: true, isRedeemed: true },
  ]);

  assert.equal(reservedPoints, 250);
  assert.equal(availablePoints, 170);
});

test("filters out past today slots while keeping express when before closing", () => {
  const morning = new Date(2026, 11, 14, 10, 15, 0);
  const morningSlots = getAvailableTodaySlots(morning, 15, "06:00 – 21:00");
  assert.ok(morningSlots.includes("12:00–12:30"));
  assert.ok(!morningSlots.includes("10:00–10:30"));
  assert.equal(isTodayExpressAvailable(morning, 15, "06:00 – 21:00"), true);

  const evening = new Date(2026, 11, 14, 20, 20, 0);
  const eveningSlots = getAvailableTodaySlots(evening, 12, "06:00 – 21:00");
  assert.deepEqual(eveningSlots, []);
  assert.equal(isTodayExpressAvailable(evening, 12, "06:00 – 21:00"), true);

  const closedSoon = new Date(2026, 11, 14, 20, 55, 0);
  assert.equal(isTodayExpressAvailable(closedSoon, 12, "06:00 – 21:00"), false);

  const tomorrow = getTomorrowSlots("06:00 – 21:00");
  assert.equal(tomorrow[0], "07:00–07:30");
  assert.ok(tomorrow.length > 0);
});
