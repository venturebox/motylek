import type {
  AppliedCouponSummary,
  CartItemInput,
  CartPricingResult,
  Coupon,
  FulfillmentMode,
  PricedLineItem,
  Product,
  SubscriptionFrequency,
} from "./types";

export const DELIVERY_FEE_PLN = 6.99;
export const FREE_DELIVERY_THRESHOLD_PLN = 59;
export const MIN_DELIVERY_ORDER_PLN = 25;

/**
 * Returns the recurring subscription discount percentage for box products.
 */
export function getSubscriptionDiscountPercent(frequency?: SubscriptionFrequency): number {
  if (frequency === "weekly" || frequency === "biweekly") return 10;
  if (frequency === "monthly") return 5;
  return 0;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Computes points currently reserved by activated (not yet redeemed) reward coupons
 * and the remaining spendable point balance.
 */
export function getAvailableCouponPoints(
  pointsBalance: number,
  coupons: Pick<Coupon, "pointsCost" | "isActive" | "isRedeemed">[]
): { reservedPoints: number; availablePoints: number } {
  const reservedPoints = coupons.reduce(
    (sum, c) => (c.isActive && !c.isRedeemed && c.pointsCost > 0 ? sum + c.pointsCost : sum),
    0
  );
  const availablePoints = Math.max(0, pointsBalance - reservedPoints);
  return { reservedPoints, availablePoints };
}

/**
 * Computes deterministic cart pricing, leaflet savings, active coupon discounts,
 * Motylki loyalty points earned/spent, and 18+ verification requirement.
 */
export function calculateCartPricing(
  cartItems: CartItemInput[],
  products: Product[],
  coupons: Coupon[],
  options?: { fulfillmentMode?: FulfillmentMode }
): CartPricingResult {
  const fulfillmentMode: FulfillmentMode = options?.fulfillmentMode ?? "pickup";
  const productMap = new Map(products.map((p) => [p.id, p]));
  const aggregatedQty = new Map<string, number>();
  const subscriptionFreqMap = new Map<string, SubscriptionFrequency>();
  const preferredWeekdayMap = new Map<string, string>();

  for (const item of cartItems) {
    if (item.quantity <= 0) continue;
    const product = productMap.get(item.productId);
    if (!product) continue;
    const prev = aggregatedQty.get(item.productId) ?? 0;
    aggregatedQty.set(item.productId, round2(prev + item.quantity));
    if (product.isSubscriptionBox) {
      subscriptionFreqMap.set(
        item.productId,
        item.subscriptionFrequency ?? "weekly"
      );
      if (item.preferredWeekday) {
        preferredWeekdayMap.set(item.productId, item.preferredWeekday);
      }
    }
  }

  const lines: PricedLineItem[] = [];
  for (const [productId, quantity] of aggregatedQty.entries()) {
    const product = productMap.get(productId)!;
    const regularSubtotal = round2(product.regularPrice * quantity);
    const promoSubtotal = round2(product.promoPrice * quantity);
    const subFreq = product.isSubscriptionBox
      ? subscriptionFreqMap.get(productId) ?? "weekly"
      : undefined;
    const subPct = product.isSubscriptionBox
      ? getSubscriptionDiscountPercent(subFreq)
      : 0;
    const subscriptionDiscount =
      subPct > 0 ? round2((promoSubtotal * subPct) / 100) : 0;
    lines.push({
      product,
      quantity,
      regularSubtotal,
      promoSubtotal,
      subscriptionFrequency: subFreq,
      preferredWeekday: product.isSubscriptionBox
        ? preferredWeekdayMap.get(productId) ?? "Piątek"
        : undefined,
      subscriptionDiscount,
      couponDiscount: 0,
      finalSubtotal: round2(Math.max(0, promoSubtotal - subscriptionDiscount)),
    });
  }

  const activeCoupons = coupons.filter((c) => c.isActive && !c.isRedeemed);
  const appliedCoupons: AppliedCouponSummary[] = [];
  let cartWideDiscount = 0;

  for (const coupon of activeCoupons) {
    let discount = 0;

    if (coupon.ruleType === "category_percent" && coupon.targetCategory && coupon.discountPercent) {
      for (const line of lines) {
        if (line.product.category === coupon.targetCategory && line.finalSubtotal > 0) {
          const lineDisc = round2((line.finalSubtotal * coupon.discountPercent) / 100);
          line.couponDiscount = round2(line.couponDiscount + lineDisc);
          line.finalSubtotal = round2(Math.max(0, line.finalSubtotal - lineDisc));
          discount = round2(discount + lineDisc);
        }
      }
    } else if (coupon.ruleType === "bundle_2plus1" && coupon.targetProductId) {
      const targetLine = lines.find((l) => l.product.id === coupon.targetProductId);
      if (targetLine && targetLine.quantity >= 3) {
        const freeUnits = Math.floor(targetLine.quantity / 3);
        const lineDisc = round2(
          Math.min(targetLine.finalSubtotal, freeUnits * targetLine.product.promoPrice)
        );
        targetLine.couponDiscount = round2(targetLine.couponDiscount + lineDisc);
        targetLine.finalSubtotal = round2(Math.max(0, targetLine.finalSubtotal - lineDisc));
        discount = lineDisc;
      }
    } else if (
      coupon.ruleType === "min_qty_unit_price" &&
      coupon.targetProductId &&
      coupon.minQty &&
      coupon.promoUnitPrice !== null
    ) {
      const targetLine = lines.find((l) => l.product.id === coupon.targetProductId);
      if (targetLine && targetLine.quantity >= coupon.minQty) {
        const diffPerUnit = Math.max(0, targetLine.product.promoPrice - coupon.promoUnitPrice);
        const lineDisc = round2(
          Math.min(targetLine.finalSubtotal, diffPerUnit * targetLine.quantity)
        );
        targetLine.couponDiscount = round2(targetLine.couponDiscount + lineDisc);
        targetLine.finalSubtotal = round2(Math.max(0, targetLine.finalSubtotal - lineDisc));
        discount = lineDisc;
      }
    } else if (coupon.ruleType === "reward_one_gr" && coupon.targetProductId) {
      const targetLine = lines.find((l) => l.product.id === coupon.targetProductId);
      if (targetLine && targetLine.quantity >= 1 && targetLine.finalSubtotal > 0.01) {
        const singlePrice = round2(targetLine.finalSubtotal / targetLine.quantity);
        const lineDisc = round2(Math.max(0, singlePrice - 0.01));
        targetLine.couponDiscount = round2(targetLine.couponDiscount + lineDisc);
        targetLine.finalSubtotal = round2(Math.max(0, targetLine.finalSubtotal - lineDisc));
        discount = lineDisc;
      }
    } else if (
      coupon.ruleType === "cart_amount_off" &&
      coupon.minCartTotal !== null &&
      coupon.amountOff !== null
    ) {
      const currentSubtotal = round2(
        lines.reduce((sum, l) => sum + l.finalSubtotal, 0) - cartWideDiscount
      );
      if (currentSubtotal >= coupon.minCartTotal) {
        discount = round2(Math.min(currentSubtotal, coupon.amountOff));
        cartWideDiscount = round2(cartWideDiscount + discount);
      }
    }

    if (discount > 0) {
      appliedCoupons.push({
        couponId: coupon.id,
        title: coupon.title,
        discountAmount: discount,
        pointsCost: coupon.pointsCost,
      });
    }
  }

  const regularTotal = round2(lines.reduce((sum, l) => sum + l.regularSubtotal, 0));
  const promoTotal = round2(lines.reduce((sum, l) => sum + l.promoSubtotal, 0));
  const leafletSavings = round2(
    lines.reduce(
      (sum, l) =>
        l.product.isLeaflet && !l.product.isRescueItem
          ? sum + Math.max(0, l.regularSubtotal - l.promoSubtotal)
          : sum,
      0
    )
  );
  const rescueSavings = round2(
    lines.reduce(
      (sum, l) =>
        l.product.isRescueItem
          ? sum + Math.max(0, l.regularSubtotal - l.promoSubtotal)
          : sum,
      0
    )
  );
  const subscriptionDiscountTotal = round2(
    lines.reduce((sum, l) => sum + l.subscriptionDiscount, 0)
  );
  const couponDiscountTotal = round2(
    appliedCoupons.reduce((sum, c) => sum + c.discountAmount, 0)
  );
  const linesAfterDiscounts = round2(lines.reduce((sum, l) => sum + l.finalSubtotal, 0));
  const itemsFinalTotal = round2(Math.max(0, linesAfterDiscounts - cartWideDiscount));
  const deliveryFee =
    fulfillmentMode === "delivery" &&
    itemsFinalTotal > 0 &&
    itemsFinalTotal < FREE_DELIVERY_THRESHOLD_PLN
      ? DELIVERY_FEE_PLN
      : 0;
  const freeDeliveryRemaining =
    fulfillmentMode === "delivery"
      ? round2(Math.max(0, FREE_DELIVERY_THRESHOLD_PLN - itemsFinalTotal))
      : 0;
  const finalTotal = round2(itemsFinalTotal + deliveryFee);
  const totalSavings = round2(Math.max(0, regularTotal - itemsFinalTotal));

  // 1 zł = 10 Motylków earned on product value (rounded down to whole points)
  const pointsEarned = Math.floor(itemsFinalTotal * 10);
  const pointsSpent = appliedCoupons.reduce((sum, c) => sum + c.pointsCost, 0);
  const requiresAgeVerification = lines.some((l) => l.product.isAgeRestricted);

  return {
    lines,
    fulfillmentMode,
    regularTotal,
    promoTotal,
    leafletSavings,
    rescueSavings,
    subscriptionDiscountTotal,
    couponDiscountTotal,
    appliedCoupons,
    itemsFinalTotal,
    deliveryFee,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_PLN,
    minDeliveryOrder: MIN_DELIVERY_ORDER_PLN,
    freeDeliveryRemaining,
    finalTotal,
    totalSavings,
    pointsEarned,
    pointsSpent,
    requiresAgeVerification,
  };
}
