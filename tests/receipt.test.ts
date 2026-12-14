import assert from "node:assert/strict";
import test from "node:test";
import { buildReceiptMetadata, wrapJpegInPdf } from "../src/lib/receiptPdf.ts";
import type { Order } from "../src/lib/types.ts";

const SAMPLE_ORDER: Order = {
  id: "ord-test-1",
  orderNumber: "MOT-5397",
  fulfillmentMode: "delivery",
  storeId: "store-wielgolas",
  storeName: "Motylek Market Wielgolas",
  storeAddress: "ul. Mińska 17, 05-334 Wielgolas",
  pickupSlot: "Szybka dostawa (~25 min)",
  pickupPin: "3578",
  qrPayload: "MOTYLEK-ODBIOR:MOT-5397:3578:store-wielgolas",
  paymentMethod: "blik",
  status: "in_delivery",
  subtotal: 31.99,
  discountTotal: 4.8,
  deliveryFee: 6.99,
  finalTotal: 34.18,
  deliveryAddressText: "ul. Słoneczna 14, 05-334 Wielgolas",
  deliveryNotes: null,
  leaveAtDoor: false,
  courierName: null,
  courierEtaMinutes: 25,
  pointsEarned: 271,
  pointsSpent: 0,
  requiresAgeCheck: false,
  ageVerifiedConfirmed: false,
  createdAt: "2026-12-14T14:00:00.000Z",
  updatedAt: "2026-12-14T14:00:00.000Z",
  items: [
    {
      id: "oi-1",
      orderId: "ord-test-1",
      productId: "prod-rycki-edam",
      productName: "Rycki Edam",
      brand: "RYKI",
      unitLabel: "zł / kg",
      quantity: 1,
      unitPrice: 31.99,
      lineTotal: 27.19,
      isAgeRestricted: false,
    },
  ],
};

test("builds Polish fiscal receipt metadata and valid PDF-1.4 bytes", () => {
  const meta = buildReceiptMetadata(SAMPLE_ORDER);
  assert.equal(meta.fiscalNumber, "#BFP-MOT5397-3578");
  assert.equal(meta.discountStr, "-4,80 zł");
  assert.equal(meta.deliveryFeeStr, "6,99 zł");
  assert.equal(meta.finalTotalStr, "34,18 zł");
  assert.equal(meta.lines.length, 1);

  const dummyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdf = wrapJpegInPdf(dummyJpeg, 760, 620);
  const text = new TextDecoder().decode(pdf);
  assert.ok(text.startsWith("%PDF-1.4\n"));
  assert.ok(text.includes("/Filter /DCTDecode"));
  assert.ok(text.includes("xref\n0 6\n"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
});
