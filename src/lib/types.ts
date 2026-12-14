export type ProductCategory =
  | "wedliny-i-sery"
  | "spizarnia"
  | "przekaski"
  | "napoje"
  | "alkohol";

export type UnitType = "szt" | "kg";

export interface Product {
  id: string;
  name: string;
  brand: string;
  subtitle: string;
  category: ProductCategory;
  unitType: UnitType;
  unitLabel: string;
  step: number;
  minQty: number;
  promoPrice: number;
  regularPrice: number;
  isLeaflet: boolean;
  isAgeRestricted: boolean;
  isSubscriptionBox?: boolean;
  boxContents?: string[];
  isRescueItem?: boolean;
  expiryLabel?: string;
  rescueStock?: number;
  visualKey: string;
  accentColor: string;
  description: string;
}

export interface Store {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  distanceKm: number;
  openHours: string;
  prepMinutes: number;
  isOpen: boolean;
}

export type CouponRuleType =
  | "category_percent"
  | "bundle_2plus1"
  | "min_qty_unit_price"
  | "reward_one_gr"
  | "cart_amount_off";

export interface Coupon {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  pointsCost: number;
  ruleType: CouponRuleType;
  targetCategory: ProductCategory | null;
  targetProductId: string | null;
  discountPercent: number | null;
  minQty: number | null;
  promoUnitPrice: number | null;
  minCartTotal: number | null;
  amountOff: number | null;
  validUntil: string;
  isActive: boolean;
  isRedeemed: boolean;
}

export type SubscriptionFrequency = "weekly" | "biweekly" | "monthly" | "once";
export type SubscriptionStatus = "active" | "paused" | "cancelled";

export interface CustomerSubscription {
  id: string;
  boxProductId: string;
  boxName: string;
  visualKey: string;
  frequency: Exclude<SubscriptionFrequency, "once">;
  preferredWeekday: string;
  fulfillmentMode: FulfillmentMode;
  storeId: string;
  storeName: string;
  deliveryAddressText: string | null;
  unitPrice: number;
  discountPercent: number;
  nextDeliveryDate: string;
  status: SubscriptionStatus;
  lastOrderId: string | null;
  createdAt: string;
}

export interface CartItemInput {
  productId: string;
  quantity: number;
  subscriptionFrequency?: SubscriptionFrequency;
  preferredWeekday?: string;
}

export interface PricedLineItem {
  product: Product;
  quantity: number;
  regularSubtotal: number;
  promoSubtotal: number;
  subscriptionFrequency?: SubscriptionFrequency;
  preferredWeekday?: string;
  subscriptionDiscount: number;
  couponDiscount: number;
  finalSubtotal: number;
}

export interface AppliedCouponSummary {
  couponId: string;
  title: string;
  discountAmount: number;
  pointsCost: number;
}

export type FulfillmentMode = "pickup" | "delivery";

export interface DeliveryAddress {
  id: string;
  label: string;
  street: string;
  postalCode: string;
  city: string;
  notes: string;
  lat: number;
  lng: number;
  nearestStoreId: string;
  distanceKm: number;
  isDefault: boolean;
}

export interface CartPricingResult {
  lines: PricedLineItem[];
  fulfillmentMode: FulfillmentMode;
  regularTotal: number;
  promoTotal: number;
  leafletSavings: number;
  rescueSavings: number;
  subscriptionDiscountTotal: number;
  couponDiscountTotal: number;
  appliedCoupons: AppliedCouponSummary[];
  itemsFinalTotal: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  minDeliveryOrder: number;
  freeDeliveryRemaining: number;
  finalTotal: number;
  totalSavings: number;
  pointsEarned: number;
  pointsSpent: number;
  requiresAgeVerification: boolean;
}

export type PaymentMethod = "blik" | "card" | "apple_pay" | "google_pay";

export type OrderStatus =
  | "paid"
  | "preparing"
  | "ready"
  | "in_delivery"
  | "picked_up"
  | "delivered";

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  brand: string;
  unitLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isAgeRestricted: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  fulfillmentMode: FulfillmentMode;
  storeId: string;
  storeName: string;
  storeAddress: string;
  pickupSlot: string;
  pickupPin: string;
  qrPayload: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  finalTotal: number;
  deliveryAddressText: string | null;
  deliveryNotes: string | null;
  leaveAtDoor: boolean;
  courierName: string | null;
  courierEtaMinutes: number | null;
  courierVehicle?: string | null;
  storeLat?: number | null;
  storeLng?: number | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  pointsEarned: number;
  pointsSpent: number;
  requiresAgeCheck: boolean;
  ageVerifiedConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface TrackingPoint {
  lat: number;
  lng: number;
}

export interface DeliveryTrackingSnapshot {
  orderId: string;
  status: OrderStatus;
  progress: number;
  etaMinutes: number;
  distanceRemainingKm: number;
  storeLat: number;
  storeLng: number;
  deliveryLat: number;
  deliveryLng: number;
  routePoints: TrackingPoint[];
  courierLat: number;
  courierLng: number;
  headingDeg: number;
  courierName: string | null;
  courierVehicle: string | null;
  courierRating: string | null;
  headline: string;
  subheadline: string;
}

export interface UserProfile {
  id: string;
  name: string;
  cardNumber: string;
  qrCodeValue: string;
  pointsBalance: number;
  selectedStoreId: string;
  fulfillmentMode: FulfillmentMode;
  selectedDeliveryAddressId: string | null;
}

export interface BootstrapPayload {
  profile: UserProfile;
  stores: Store[];
  deliveryAddresses: DeliveryAddress[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  subscriptions: CustomerSubscription[];
  favoriteProductIds: string[];
}
