import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateCartPricing,
  getSubscriptionDiscountPercent,
} from "../src/lib/pricing.ts";
import {
  canChangeSubscriptionWeekday,
  validateSubscriptionUpdate,
} from "../src/lib/subscriptions.ts";
import type { Product } from "../src/lib/types.ts";

const BOX_PRODUCTS: Product[] = [
  {
    id: "box-owocowy",
    name: "Box owocowy",
    brand: "MOTYLEK ŚWIEŻE",
    subtitle: "Zestaw 3 kg owoców",
    category: "spizarnia",
    unitType: "szt",
    unitLabel: "zł / box",
    step: 1,
    minQty: 1,
    promoPrice: 39.9,
    regularPrice: 39.9,
    isLeaflet: false,
    isAgeRestricted: false,
    isSubscriptionBox: true,
    boxContents: ["Jabłka 1 kg", "Banany 1 kg"],
    visualKey: "box-fruit",
    accentColor: "#16A34A",
    description: "",
  },
  {
    id: "box-warzywny",
    name: "Box warzywny",
    brand: "MOTYLEK ŚWIEŻE",
    subtitle: "Zestaw 3,5 kg warzyw",
    category: "spizarnia",
    unitType: "szt",
    unitLabel: "zł / box",
    step: 1,
    minQty: 1,
    promoPrice: 34.9,
    regularPrice: 34.9,
    isLeaflet: false,
    isAgeRestricted: false,
    isSubscriptionBox: true,
    boxContents: ["Pomidory 0,8 kg", "Ogórki 0,7 kg"],
    visualKey: "box-veggie",
    accentColor: "#15803D",
    description: "",
  },
];

test("returns expected discount percent for subscription frequencies", () => {
  assert.equal(getSubscriptionDiscountPercent("weekly"), 10);
  assert.equal(getSubscriptionDiscountPercent("biweekly"), 10);
  assert.equal(getSubscriptionDiscountPercent("monthly"), 5);
  assert.equal(getSubscriptionDiscountPercent("once"), 0);
  assert.equal(getSubscriptionDiscountPercent(undefined), 0);
});

test("applies 10% weekly and 5% monthly subscription discounts and updates delivery fee", () => {
  const weeklyRes = calculateCartPricing(
    [
      {
        productId: "box-owocowy",
        quantity: 1,
        subscriptionFrequency: "weekly",
        preferredWeekday: "Piątek",
      },
    ],
    BOX_PRODUCTS,
    [],
    { fulfillmentMode: "delivery" }
  );

  assert.equal(weeklyRes.subscriptionDiscountTotal, 3.99);
  assert.equal(weeklyRes.itemsFinalTotal, 35.91);
  assert.equal(weeklyRes.deliveryFee, 6.99);
  assert.equal(weeklyRes.finalTotal, 42.9);
  assert.equal(weeklyRes.pointsEarned, 359);
  assert.equal(weeklyRes.lines[0]?.preferredWeekday, "Piątek");

  const monthlyBothRes = calculateCartPricing(
    [
      {
        productId: "box-owocowy",
        quantity: 1,
        subscriptionFrequency: "monthly",
      },
      {
        productId: "box-warzywny",
        quantity: 1,
        subscriptionFrequency: "weekly",
      },
    ],
    BOX_PRODUCTS,
    [],
    { fulfillmentMode: "delivery" }
  );

  // 39.90 * 0.95 = 37.90 (discount 2.00) + 34.90 * 0.90 = 31.41 (discount 3.49) = 69.31 >= 59 PLN
  assert.equal(monthlyBothRes.subscriptionDiscountTotal, 5.49);
  assert.equal(monthlyBothRes.itemsFinalTotal, 69.31);
  assert.equal(monthlyBothRes.deliveryFee, 0);
  assert.equal(monthlyBothRes.finalTotal, 69.31);
});

test("charges full price without discount for one-time box purchase", () => {
  const onceRes = calculateCartPricing(
    [{ productId: "box-warzywny", quantity: 1, subscriptionFrequency: "once" }],
    BOX_PRODUCTS,
    [],
    { fulfillmentMode: "pickup" }
  );

  assert.equal(onceRes.subscriptionDiscountTotal, 0);
  assert.equal(onceRes.itemsFinalTotal, 34.9);
  assert.equal(onceRes.finalTotal, 34.9);
});

test("enforces non-extendable, non-cancellable subscriptions while allowing weekday change for longer plans", () => {
  assert.equal(canChangeSubscriptionWeekday("weekly"), false);
  assert.equal(canChangeSubscriptionWeekday("biweekly"), true);
  assert.equal(canChangeSubscriptionWeekday("monthly"), true);

  assert.equal(
    validateSubscriptionUpdate("active", "biweekly", { preferredWeekday: "Środa" }),
    "Środa"
  );
  assert.equal(
    validateSubscriptionUpdate("active", "monthly", { preferredWeekday: "Sobota" }),
    "Sobota"
  );

  assert.throws(
    () => validateSubscriptionUpdate("active", "weekly", { preferredWeekday: "Środa" }),
    /dłuższych subskrypcjach/i
  );

  assert.throws(
    () => validateSubscriptionUpdate("active", "monthly", { status: "cancelled" }),
    /nie można modyfikować, anulować ani przedłużać/i
  );
  assert.throws(
    () => validateSubscriptionUpdate("active", "weekly", { frequency: "monthly" }),
    /nie można modyfikować, anulować ani przedłużać/i
  );
  assert.throws(
    () => validateSubscriptionUpdate("cancelled", "biweekly", { preferredWeekday: "Piątek" }),
    /zakończona/i
  );
});
