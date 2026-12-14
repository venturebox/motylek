import assert from "node:assert/strict";
import test from "node:test";
import { buildCategorySummaries, matchesProductSearch } from "../src/lib/categories.ts";
import type { Product } from "../src/lib/types.ts";

const SAMPLE_CATALOG: Product[] = [
  {
    id: "p1",
    name: "Chleb wiejski na zakwasie",
    brand: "PIEKARNIA MOTYLEK",
    subtitle: "500g",
    category: "spizarnia",
    unitType: "szt",
    unitLabel: "zł/szt",
    step: 1,
    minQty: 1,
    promoPrice: 5.49,
    regularPrice: 5.49,
    isLeaflet: false,
    isAgeRestricted: false,
    visualKey: "bread-loaf",
    accentColor: "#B45309",
    description: "",
  },
  {
    id: "p2",
    name: "Ryż biały Britta 4x100g",
    brand: "BRITTA",
    subtitle: "4x100g",
    category: "spizarnia",
    unitType: "szt",
    unitLabel: "zł/szt",
    step: 1,
    minQty: 1,
    promoPrice: 4.99,
    regularPrice: 6.49,
    isLeaflet: true,
    isAgeRestricted: false,
    visualKey: "rice-britta",
    accentColor: "#1B3B8C",
    description: "",
  },
  {
    id: "p3",
    name: "Rycki Edam",
    brand: "RYKI",
    subtitle: "Ser żółty",
    category: "wedliny-i-sery",
    unitType: "kg",
    unitLabel: "zł/kg",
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
    id: "p4",
    name: "Mleko UHT 3,2% 1l",
    brand: "ŁACIATE",
    subtitle: "1l",
    category: "napoje",
    unitType: "szt",
    unitLabel: "zł/szt",
    step: 1,
    minQty: 1,
    promoPrice: 4.49,
    regularPrice: 4.49,
    isLeaflet: false,
    isAgeRestricted: false,
    visualKey: "milk",
    accentColor: "#1B3B8C",
    description: "",
  },
];

test("aggregates total, regular, and leaflet item counts per department", () => {
  const summaries = buildCategorySummaries(SAMPLE_CATALOG);
  assert.equal(summaries.length, 5);

  const pantry = summaries.find((c) => c.id === "spizarnia");
  assert.deepEqual(
    {
      totalCount: pantry?.totalCount,
      regularCount: pantry?.regularCount,
      leafletCount: pantry?.leafletCount,
    },
    { totalCount: 2, regularCount: 1, leafletCount: 1 }
  );

  const deli = summaries.find((c) => c.id === "wedliny-i-sery");
  assert.deepEqual(
    {
      totalCount: deli?.totalCount,
      regularCount: deli?.regularCount,
      leafletCount: deli?.leafletCount,
    },
    { totalCount: 1, regularCount: 0, leafletCount: 1 }
  );

  const alcohol = summaries.find((c) => c.id === "alkohol");
  assert.equal(alcohol?.totalCount, 0);
});

test("matches product search across name, brand, and subtitle case-insensitively", () => {
  assert.equal(matchesProductSearch(SAMPLE_CATALOG[0], "wiejski"), true);
  assert.equal(matchesProductSearch(SAMPLE_CATALOG[1], "britta"), true);
  assert.equal(matchesProductSearch(SAMPLE_CATALOG[2], "żółty"), true);
  assert.equal(matchesProductSearch(SAMPLE_CATALOG[3], "czekolada"), false);
});
