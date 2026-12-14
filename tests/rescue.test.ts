import assert from "node:assert/strict";
import test from "node:test";
import { calculateCartPricing } from "../src/lib/pricing.ts";
import type { Product } from "../src/lib/types.ts";

const PRODUCTS: Product[] = [
  {
    id: "rescue-chleb-wiejski",
    name: "Chleb wiejski na zakwasie · dziś",
    brand: "PIEKARNIA MOTYLEK",
    subtitle: "Bochenek 500 g",
    category: "spizarnia",
    unitType: "szt",
    unitLabel: "zł / szt.",
    step: 1,
    minQty: 1,
    promoPrice: 2.49,
    regularPrice: 5.49,
    isLeaflet: false,
    isAgeRestricted: false,
    isRescueItem: true,
    expiryLabel: "Dziś do 21:00",
    rescueStock: 4,
    visualKey: "bread-loaf",
    accentColor: "#B45309",
    description: "",
  },
  {
    id: "prod-ser-gouda",
    name: "Ser Gouda 150g",
    brand: "MLEKPOL",
    subtitle: "Plastry 150 g",
    category: "wedliny-i-sery",
    unitType: "szt",
    unitLabel: "zł / szt.",
    step: 1,
    minQty: 1,
    promoPrice: 4.49,
    regularPrice: 5.99,
    isLeaflet: true,
    isAgeRestricted: false,
    visualKey: "cheese-gouda",
    accentColor: "#D97706",
    description: "",
  },
];

test("separates rescueSavings from leafletSavings in cart pricing", () => {
  const rescueOnly = calculateCartPricing(
    [{ productId: "rescue-chleb-wiejski", quantity: 2 }],
    PRODUCTS,
    []
  );

  assert.equal(rescueOnly.leafletSavings, 0);
  assert.equal(rescueOnly.rescueSavings, 6.0);
  assert.equal(rescueOnly.itemsFinalTotal, 4.98);
  assert.equal(rescueOnly.totalSavings, 6.0);

  const mixed = calculateCartPricing(
    [
      { productId: "rescue-chleb-wiejski", quantity: 1 },
      { productId: "prod-ser-gouda", quantity: 1 },
    ],
    PRODUCTS,
    []
  );

  assert.equal(mixed.rescueSavings, 3.0);
  assert.equal(mixed.leafletSavings, 1.5);
  assert.equal(mixed.totalSavings, 4.5);
});
