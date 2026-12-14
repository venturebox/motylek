import assert from "node:assert/strict";
import test from "node:test";
import { calculateCartPricing } from "../src/lib/pricing.ts";
import type { Coupon, Product } from "../src/lib/types.ts";

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "prod-rycki-edam",
    name: "Rycki Edam",
    brand: "RYKI",
    subtitle: "Ser żółty",
    category: "wedliny-i-sery",
    unitType: "kg",
    unitLabel: "zł / kg",
    step: 0.25,
    minQty: 0.25,
    promoPrice: 31.99,
    regularPrice: 42.99,
    isLeaflet: true,
    isAgeRestricted: false,
    visualKey: "cheese-edam",
    accentColor: "#E32629",
    description: "",
  },
  {
    id: "prod-mus-dawtona",
    name: "Mus owocowy Dawtona 100g",
    brand: "DAWTONA",
    subtitle: "Mus",
    category: "przekaski",
    unitType: "szt",
    unitLabel: "zł / szt.",
    step: 1,
    minQty: 1,
    promoPrice: 1.69,
    regularPrice: 2.29,
    isLeaflet: true,
    isAgeRestricted: false,
    visualKey: "dawtona-mousse",
    accentColor: "#DB2777",
    description: "",
  },
  {
    id: "prod-warka",
    name: "Piwo Warka puszka 0,5l",
    brand: "WARKA CLASSIC",
    subtitle: "Piwo",
    category: "alkohol",
    unitType: "szt",
    unitLabel: "zł / szt.",
    step: 1,
    minQty: 1,
    promoPrice: 3.19,
    regularPrice: 4.19,
    isLeaflet: true,
    isAgeRestricted: true,
    visualKey: "warka-beer",
    accentColor: "#B91C1C",
    description: "",
  },
];

const SAMPLE_COUPONS: Coupon[] = [
  {
    id: "coup-wedliny-15",
    title: "-15% na Wędliny i Sery",
    subtitle: "",
    badge: "HIT APKI",
    pointsCost: 0,
    ruleType: "category_percent",
    targetCategory: "wedliny-i-sery",
    targetProductId: null,
    discountPercent: 15,
    minQty: null,
    promoUnitPrice: null,
    minCartTotal: null,
    amountOff: null,
    validUntil: "11.12.2026",
    isActive: true,
    isRedeemed: false,
  },
  {
    id: "coup-dawtona-2plus1",
    title: "2+1 GRATIS: Mus Dawtona",
    subtitle: "",
    badge: "2+1",
    pointsCost: 0,
    ruleType: "bundle_2plus1",
    targetCategory: null,
    targetProductId: "prod-mus-dawtona",
    discountPercent: null,
    minQty: 3,
    promoUnitPrice: null,
    minCartTotal: null,
    amountOff: null,
    validUntil: "11.12.2026",
    isActive: true,
    isRedeemed: false,
  },
  {
    id: "coup-warka-4pack",
    title: "Warka 4-pak",
    subtitle: "",
    badge: "4-PAK",
    pointsCost: 0,
    ruleType: "min_qty_unit_price",
    targetCategory: null,
    targetProductId: "prod-warka",
    discountPercent: null,
    minQty: 4,
    promoUnitPrice: 2.79,
    minCartTotal: null,
    amountOff: null,
    validUntil: "11.12.2026",
    isActive: true,
    isRedeemed: false,
  },
];

test("calculates leaflet savings, weight qty, and category coupon discount", () => {
  const result = calculateCartPricing(
    [{ productId: "prod-rycki-edam", quantity: 0.5 }],
    SAMPLE_PRODUCTS,
    SAMPLE_COUPONS
  );

  // 0.5 kg * 31.99 = 16.00 promo, 15% off = 2.40 -> 13.60
  assert.equal(result.promoTotal, 16);
  assert.equal(result.couponDiscountTotal, 2.4);
  assert.equal(result.finalTotal, 13.6);
  assert.equal(result.pointsEarned, 136);
  assert.equal(result.requiresAgeVerification, false);
});

test("applies 2+1 gratis on Dawtona and 4-pack price on Warka with 18+ flag", () => {
  const result = calculateCartPricing(
    [
      { productId: "prod-mus-dawtona", quantity: 3 },
      { productId: "prod-warka", quantity: 4 },
    ],
    SAMPLE_PRODUCTS,
    SAMPLE_COUPONS
  );

  // Dawtona: 3 * 1.69 = 5.07 - 1.69 = 3.38
  // Warka: 4 * 3.19 = 12.76 - 4*(3.19 - 2.79) = 12.76 - 1.60 = 11.16
  assert.equal(result.couponDiscountTotal, 3.29);
  assert.equal(result.finalTotal, 14.54);
  assert.equal(result.requiresAgeVerification, true);
});

test("adds delivery fee below free threshold and waives it at or above 59 PLN", () => {
  const paidDelivery = calculateCartPricing(
    [{ productId: "prod-rycki-edam", quantity: 1 }],
    SAMPLE_PRODUCTS,
    [],
    { fulfillmentMode: "delivery" }
  );
  assert.equal(paidDelivery.itemsFinalTotal, 31.99);
  assert.equal(paidDelivery.deliveryFee, 6.99);
  assert.equal(paidDelivery.freeDeliveryRemaining, 27.01);
  assert.equal(paidDelivery.finalTotal, 38.98);
  assert.equal(paidDelivery.pointsEarned, 319);

  const freeDelivery = calculateCartPricing(
    [{ productId: "prod-rycki-edam", quantity: 2 }],
    SAMPLE_PRODUCTS,
    [],
    { fulfillmentMode: "delivery" }
  );
  assert.equal(freeDelivery.itemsFinalTotal, 63.98);
  assert.equal(freeDelivery.deliveryFee, 0);
  assert.equal(freeDelivery.freeDeliveryRemaining, 0);
  assert.equal(freeDelivery.finalTotal, 63.98);
});
