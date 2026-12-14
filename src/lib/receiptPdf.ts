import type { Order } from "./types";

export interface ReceiptLineEntry {
  name: string;
  qtyDetail: string;
  totalStr: string;
  taxCode: "A" | "B";
}

export interface ReceiptMetadata {
  fiscalNumber: string;
  issuedAtStr: string;
  nip: string;
  storeName: string;
  storeAddress: string;
  paymentLabel: string;
  lines: ReceiptLineEntry[];
  netTotalStr: string;
  vatAmountStr: string;
  finalTotalStr: string;
  discountStr: string | null;
  deliveryFeeStr: string | null;
  pointsEarned: number;
}

function formatPlnValue(value: number): string {
  return `${value.toFixed(2).replace(".", ",")} zł`;
}

/**
 * Builds deterministic fiscal receipt metadata from an order for preview and PDF rendering.
 */
export function buildReceiptMetadata(order: Order): ReceiptMetadata {
  const created = new Date(order.createdAt);
  const validDate = Number.isNaN(created.getTime()) ? new Date() : created;
  const issuedAtStr = `${validDate.toLocaleDateString("pl-PL")} ${validDate.toLocaleTimeString(
    "pl-PL",
    { hour: "2-digit", minute: "2-digit" }
  )}`;

  const lines: ReceiptLineEntry[] = order.items.map((item) => {
    const unitKind = item.unitLabel.includes("kg") ? "kg" : "szt";
    const qtyStr =
      unitKind === "kg"
        ? `${item.quantity.toFixed(2).replace(".", ",")} kg`
        : `${item.quantity} szt.`;
    const unitPriceStr = `${item.unitPrice.toFixed(2).replace(".", ",")}`;
    return {
      name: item.productName,
      qtyDetail: `${qtyStr} x ${unitPriceStr}`,
      totalStr: formatPlnValue(item.lineTotal),
      taxCode: item.isAgeRestricted ? "A" : "B",
    };
  });

  // Simplified Polish retail VAT split (weighted ~8% groceries / 23% alcohol & delivery)
  const netApprox = Math.round((order.finalTotal / 1.08) * 100) / 100;
  const vatApprox = Math.round((order.finalTotal - netApprox) * 100) / 100;

  return {
    fiscalNumber: `#BFP-${order.orderNumber.replace(/[^0-9A-Z]/g, "")}-${order.pickupPin}`,
    issuedAtStr,
    nip: "525-284-19-03",
    storeName: order.storeName,
    storeAddress: order.storeAddress,
    paymentLabel: order.paymentMethod.toUpperCase().replace("_", " "),
    lines,
    netTotalStr: formatPlnValue(netApprox),
    vatAmountStr: formatPlnValue(vatApprox),
    finalTotalStr: formatPlnValue(order.finalTotal),
    discountStr: order.discountTotal > 0 ? `-${formatPlnValue(order.discountTotal)}` : null,
    deliveryFeeStr: order.deliveryFee > 0 ? formatPlnValue(order.deliveryFee) : null,
    pointsEarned: order.pointsEarned,
  };
}

/**
 * Wraps raw JPEG bytes into a compliant single-page PDF 1.4 binary document.
 */
export function wrapJpegInPdf(
  jpegBytes: Uint8Array,
  widthPx: number,
  heightPx: number
): Uint8Array {
  const enc = new TextEncoder();
  const pageW = 320;
  const pageH = Math.max(200, Math.round((heightPx / Math.max(1, widthPx)) * pageW));
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = enc.encode(contentStream);

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0
  let cursor = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    cursor += bytes.length;
  };
  const pushStr = (str: string) => pushBytes(enc.encode(str));

  pushStr("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object 1: Catalog
  offsets.push(cursor);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Object 2: Pages
  offsets.push(cursor);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // Object 3: Page
  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>\nendobj\n`
  );

  // Object 4: Page Content Stream
  offsets.push(cursor);
  pushStr(`4 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr("\nendstream\nendobj\n");

  // Object 5: Embedded JPEG Image
  offsets.push(cursor);
  pushStr(
    `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  const xrefOffset = cursor;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Renders a crisp fiscal Polish e-Paragon on an offscreen canvas (supporting all
 * Polish diacritics) and downloads it as `e-paragon-<orderNumber>.pdf`.
 */
export function downloadOrderReceiptPdf(order: Order): void {
  const meta = buildReceiptMetadata(order);
  const width = 760;
  const lineH = 34;
  const extraRows = (meta.discountStr ? 1 : 0) + (meta.deliveryFeeStr ? 1 : 0);
  const height = 560 + meta.lines.length * 54 + extraRows * lineH;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Crisp paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  // Subtle top brand stripe
  ctx.fillStyle = "#1B3B8C";
  ctx.fillRect(0, 0, width, 14);
  ctx.fillStyle = "#E32629";
  ctx.fillRect(0, 14, width, 6);

  const padX = 52;
  let y = 76;

  ctx.textAlign = "center";
  ctx.fillStyle = "#111827";
  ctx.font = "bold 32px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("MOTYLEK MARKET SP. Z O.O.", width / 2, y);

  y += 34;
  ctx.fillStyle = "#475569";
  ctx.font = "21px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(meta.storeName, width / 2, y);

  y += 28;
  ctx.fillText(meta.storeAddress, width / 2, y);

  y += 28;
  ctx.fillText(`NIP: ${meta.nip}   ·   ${meta.issuedAtStr}`, width / 2, y);

  const drawDashed = (lineY: number) => {
    ctx.save();
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(padX, lineY);
    ctx.lineTo(width - padX, lineY);
    ctx.stroke();
    ctx.restore();
  };

  y += 32;
  drawDashed(y);

  y += 42;
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 26px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("PARAGON FISKALNY", width / 2, y);

  y += 30;
  ctx.fillStyle = "#64748B";
  ctx.font = "19px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`Zamówienie: ${order.orderNumber} (${order.fulfillmentMode === "delivery" ? "Dostawa" : "Odbiór"})`, width / 2, y);

  y += 26;
  drawDashed(y);

  y += 40;
  for (const item of meta.lines) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#0F172A";
    ctx.font = "600 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(item.name.slice(0, 34), padX, y);

    ctx.textAlign = "right";
    ctx.font = "bold 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`${item.totalStr} ${item.taxCode}`, width - padX, y);

    y += 26;
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = "19px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(item.qtyDetail, padX + 12, y);

    y += 30;
  }

  drawDashed(y);
  y += 34;

  if (meta.discountStr) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#047857";
    ctx.font = "600 21px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("Rabat z kuponów Motylek", padX, y);
    ctx.textAlign = "right";
    ctx.font = "bold 21px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(meta.discountStr, width - padX, y);
    y += lineH;
  }

  if (meta.deliveryFeeStr) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#334155";
    ctx.font = "21px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("Dostawa pod adres", padX, y);
    ctx.textAlign = "right";
    ctx.font = "bold 21px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(meta.deliveryFeeStr, width - padX, y);
    y += lineH;
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748B";
  ctx.font = "19px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`Sprzedaż opodatkowana (netto ${meta.netTotalStr})`, padX, y);
  ctx.textAlign = "right";
  ctx.fillText(`PTU ${meta.vatAmountStr}`, width - padX, y);

  y += 38;
  ctx.textAlign = "left";
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 30px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("SUMA PLN", padX, y);
  ctx.textAlign = "right";
  ctx.font = "bold 30px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(meta.finalTotalStr, width - padX, y);

  y += 34;
  ctx.textAlign = "left";
  ctx.fillStyle = "#334155";
  ctx.font = "20px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`Płatność: ${meta.paymentLabel}`, padX, y);
  ctx.textAlign = "right";
  ctx.fillStyle = "#1B3B8C";
  ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`+${meta.pointsEarned} Motylków`, width - padX, y);

  y += 32;
  drawDashed(y);

  y += 40;
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = "18px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`Nr e-paragonu: ${meta.fiscalNumber}`, width / 2, y);

  y += 28;
  ctx.fillText("Dziękujemy i zapraszamy ponownie!", width / 2, y);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const base64 = dataUrl.split(",")[1];
  const jpegBytes = base64ToUint8Array(base64);
  const pdfBytes = wrapJpegInPdf(jpegBytes, width, height);

  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = `e-paragon-${order.orderNumber}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}
