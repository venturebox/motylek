"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Heart,
  Home,
  MapPin,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Tag,
  Ticket,
  Truck,
} from "lucide-react";
import { matchesProductSearch, PRODUCT_CATEGORY_META } from "@/lib/categories";
import { formatStoreLocality } from "@/lib/format";
import { calculateCartPricing } from "@/lib/pricing";
import {
  canChangeSubscriptionWeekday,
  SUBSCRIPTION_WEEKDAYS,
} from "@/lib/subscriptions";
import {
  BootstrapPayload,
  CartItemInput,
  Coupon,
  CustomerSubscription,
  DeliveryAddress,
  FulfillmentMode,
  Order,
  Product,
  ProductCategory,
  Store,
  SubscriptionFrequency,
  UserProfile,
} from "@/lib/types";
import {
  CategoriesView,
  DirectoryCategorySelection,
} from "./CategoriesView";
import { CheckoutModal } from "./CheckoutModal";
import { CouponsView } from "./CouponsView";
import { DeliveryAddressModal } from "./DeliveryAddressModal";
import { LoyaltyCardModal } from "./LoyaltyCardModal";
import { ButterflyIcon, MotylekLogo } from "./MotylekLogo";
import { OrderDetailModal } from "./OrderDetailModal";
import { formatPln, ProductCard } from "./ProductCard";
import { ProductDetailModal } from "./ProductDetailModal";
import { ProductVisual } from "./ProductVisual";
import { RescueFoodSection } from "./RescueFoodSection";
import { StoreSelectorModal } from "./StoreSelectorModal";
import {
  SUBSCRIPTION_FREQUENCY_LABEL,
  SubscriptionBoxModal,
} from "./SubscriptionBoxModal";

type ActiveTab = "start" | "oferta" | "kupony" | "zamowienia";
type CategoryFilter = "all" | "leaflet" | "favorites" | ProductCategory;

const CIRCULAR_CATEGORIES: {
  id: CategoryFilter;
  label: string;
  visualKey?: string;
}[] = [
  { id: "all", label: "Wszystkie", visualKey: "cat-all" },
  { id: "leaflet", label: "Gazetka", visualKey: "cat-leaflet" },
  ...PRODUCT_CATEGORY_META.map(({ id, label, visualKey }) => ({
    id,
    label,
    visualKey,
  })),
  { id: "favorites", label: "Ulubione" },
];

const STATUS_BADGE: Record<Order["status"], { label: string; className: string }> = {
  paid: { label: "Opłacone", className: "bg-blue-50 text-[#1B3B8C]" },
  preparing: { label: "Pakowanie", className: "bg-amber-50 text-amber-800" },
  ready: { label: "Gotowe do odbioru", className: "bg-emerald-50 text-emerald-800" },
  in_delivery: { label: "Kurier w drodze", className: "bg-blue-50 text-[#1B3B8C]" },
  picked_up: { label: "Odebrane", className: "bg-slate-100 text-slate-600" },
  delivered: { label: "Dostarczone", className: "bg-slate-100 text-slate-600" },
};

export function MotylekApp({ initialData }: { initialData: BootstrapPayload }) {
  const [profile, setProfile] = useState<UserProfile>(initialData.profile);
  const [stores] = useState<Store[]>(initialData.stores);
  const [deliveryAddresses, setDeliveryAddresses] = useState<DeliveryAddress[]>(
    initialData.deliveryAddresses ?? []
  );
  const [products, setProducts] = useState<Product[]>(initialData.products);
  const [coupons, setCoupons] = useState<Coupon[]>(initialData.coupons);
  const [orders, setOrders] = useState<Order[]>(initialData.orders);
  const [subscriptions, setSubscriptions] = useState<CustomerSubscription[]>(
    initialData.subscriptions ?? []
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(
    initialData.favoriteProductIds ?? []
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>("start");
  const [startSubView, setStartSubView] = useState<"home" | "categories">("home");
  const [directoryCategory, setDirectoryCategory] =
    useState<DirectoryCategorySelection | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [cart, setCart] = useState<CartItemInput[]>([]);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [activeBoxModal, setActiveBoxModal] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeTab, startSubView, directoryCategory]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2500);
  };

  const fulfillmentMode: FulfillmentMode = profile.fulfillmentMode ?? "pickup";

  const selectedAddress = useMemo(
    () =>
      deliveryAddresses.find((a) => a.id === profile.selectedDeliveryAddressId) ??
      deliveryAddresses[0] ??
      null,
    [deliveryAddresses, profile.selectedDeliveryAddressId]
  );

  const pickupStore = useMemo(
    () => stores.find((s) => s.id === profile.selectedStoreId) ?? stores[0],
    [stores, profile.selectedStoreId]
  );

  const deliveryStore = useMemo(() => {
    if (selectedAddress) {
      return stores.find((s) => s.id === selectedAddress.nearestStoreId) ?? pickupStore;
    }
    return pickupStore;
  }, [selectedAddress, stores, pickupStore]);

  const checkoutStore = fulfillmentMode === "delivery" ? deliveryStore : pickupStore;

  const pricing = useMemo(
    () => calculateCartPricing(cart, products, coupons, { fulfillmentMode }),
    [cart, products, coupons, fulfillmentMode]
  );

  const qtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [cart]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const openCategoriesView = (initialCategory: DirectoryCategorySelection | null = null) => {
    setActiveTab("start");
    setDirectoryCategory(initialCategory);
    setStartSubView("categories");
  };

  const leafletProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => p.isLeaflet && matchesProductSearch(p, q));
  }, [products, searchQuery]);

  const regularSearchCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter(
      (p) =>
        !p.isSubscriptionBox &&
        !p.isRescueItem &&
        !p.isLeaflet &&
        matchesProductSearch(p, q)
    ).length;
  }, [products, searchQuery]);

  const catalogProducts = useMemo(
    () => products.filter((p) => !p.isSubscriptionBox && !p.isRescueItem),
    [products]
  );

  const rescueProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => p.isRescueItem && matchesProductSearch(p, q));
  }, [products, searchQuery]);

  const subscriptionBoxes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => p.isSubscriptionBox && matchesProductSearch(p, q));
  }, [products, searchQuery]);

  // Start "Oferta" shows only regular-price items; discounts belong exclusively in Gazetka.
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogProducts.filter((p) => {
      if (p.isLeaflet) return false;
      if (categoryFilter === "favorites" && !favoriteSet.has(p.id)) return false;
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "leaflet" &&
        categoryFilter !== "favorites" &&
        p.category !== categoryFilter
      ) {
        return false;
      }
      return matchesProductSearch(p, q);
    });
  }, [catalogProducts, categoryFilter, searchQuery, favoriteSet]);

  const visibleStartCategories = useMemo(() => {
    const regularCats = new Set(
      catalogProducts.filter((p) => !p.isLeaflet).map((p) => p.category)
    );
    return CIRCULAR_CATEGORIES.filter(
      (cat) =>
        cat.id === "all" ||
        cat.id === "leaflet" ||
        cat.id === "favorites" ||
        regularCats.has(cat.id)
    );
  }, [catalogProducts]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== "picked_up" && o.status !== "delivered"),
    [orders]
  );
  const pastOrders = useMemo(
    () => orders.filter((o) => o.status === "picked_up" || o.status === "delivered"),
    [orders]
  );

  const handleOrderSynced = useCallback((updated: Order) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setSelectedOrder((prev) => (prev && prev.id === updated.id ? updated : prev));
  }, []);

  const activeDeliveryIds = useMemo(
    () =>
      orders
        .filter((o) => o.fulfillmentMode === "delivery" && o.status !== "delivered")
        .map((o) => o.id),
    [orders]
  );
  const activeDeliveryIdsKey = activeDeliveryIds.join(",");

  // Keep all active delivery order statuses synchronized in background for Start banner & Zamówienia tab
  useEffect(() => {
    if (!activeDeliveryIdsKey) return;
    const ids = activeDeliveryIdsKey.split(",").filter(Boolean);
    if (ids.length === 0) return;

    let cancelled = false;
    const syncTracking = async () => {
      await Promise.all(
        ids.map(async (orderId) => {
          try {
            const res = await fetch(`/api/orders/${orderId}/tracking`, {
              cache: "no-store",
            });
            if (!res.ok || cancelled) return;
            const data = (await res.json()) as { order?: Order };
            if (!cancelled && data.order) {
              handleOrderSynced(data.order);
            }
          } catch {
            // Ignore transient network errors
          }
        })
      );
    };

    syncTracking();
    const timer = setInterval(syncTracking, 3500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeDeliveryIdsKey, handleOrderSynced]);

  const relatedForDetail = useMemo(() => {
    if (!detailProduct) return [];
    return products.filter(
      (p) =>
        !p.isSubscriptionBox &&
        !p.isRescueItem &&
        p.category === detailProduct.category &&
        p.id !== detailProduct.id
    );
  }, [detailProduct, products]);

  const handleAddProduct = (product: Product) => {
    const maxRescue = product.isRescueItem ? Math.max(0, product.rescueStock ?? 0) : null;
    if (maxRescue !== null && maxRescue === 0) {
      showToast("Ten produkt został wyprzedany.");
      return;
    }

    const currentQty = qtyByProduct.get(product.id) ?? 0;
    const candidateQty =
      currentQty > 0
        ? Math.round((currentQty + product.step) * 100) / 100
        : product.minQty;
    if (maxRescue !== null && candidateQty > maxRescue) {
      showToast(`Dostępne maks. ${maxRescue} szt.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: candidateQty } : i
        );
      }
      return [...prev, { productId: product.id, quantity: product.minQty }];
    });
    showToast(`Dodano: ${product.name}`);
  };

  const handleSetProductQty = (product: Product, qty: number) => {
    const maxRescue = product.isRescueItem ? Math.max(0, product.rescueStock ?? 0) : null;
    const rawQty = Math.round(qty * 100) / 100;
    const cleanQty = maxRescue !== null ? Math.min(maxRescue, rawQty) : rawQty;

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (cleanQty <= 0.001) {
        return prev.filter((i) => i.productId !== product.id);
      }
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: cleanQty } : i
        );
      }
      return [...prev, { productId: product.id, quantity: cleanQty }];
    });
    showToast(`W koszyku: ${product.name}`);
  };

  const handleBuyNow = (product: Product, qty: number) => {
    handleSetProductQty(product, qty);
    setDetailProduct(null);
    setCheckoutOpen(true);
  };

  const handleAddSubscriptionBox = (
    box: Product,
    frequency: SubscriptionFrequency,
    preferredWeekday: string
  ) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === box.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === box.id
            ? { ...i, subscriptionFrequency: frequency, preferredWeekday }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: box.id,
          quantity: 1,
          subscriptionFrequency: frequency,
          preferredWeekday,
        },
      ];
    });
    showToast(`${box.name}: ${SUBSCRIPTION_FREQUENCY_LABEL[frequency]}`);
  };

  const handleOrderBoxNow = (
    box: Product,
    frequency: SubscriptionFrequency,
    preferredWeekday: string
  ) => {
    handleAddSubscriptionBox(box, frequency, preferredWeekday);
    setActiveBoxModal(null);
    setCheckoutOpen(true);
  };

  const handleChangeCartBoxFrequency = (
    productId: string,
    frequency: SubscriptionFrequency
  ) => {
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, subscriptionFrequency: frequency } : i
      )
    );
  };

  const handleChangeSubscriptionWeekday = async (
    subscriptionId: string,
    preferredWeekday: string
  ) => {
    try {
      const res = await fetch(`/api/subscriptions/${subscriptionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredWeekday }),
      });
      const data = (await res.json()) as {
        subscriptions?: CustomerSubscription[];
        error?: string;
      };
      if (res.ok && data.subscriptions) {
        setSubscriptions(data.subscriptions);
        showToast(`Zmieniono dzień realizacji: ${preferredWeekday}`);
      } else if (data.error) {
        showToast(data.error);
      }
    } catch {
      showToast("Nie udało się zmienić dnia realizacji.");
    }
  };

  const handleBuyNewSubscription = (boxProductId: string) => {
    const targetBox = products.find((p) => p.id === boxProductId && p.isSubscriptionBox);
    if (targetBox) {
      setActiveBoxModal(targetBox);
    } else {
      setActiveTab("start");
      setStartSubView("home");
    }
  };

  const handleChangeQty = (product: Product, delta: number) => {
    const maxRescue = product.isRescueItem ? Math.max(0, product.rescueStock ?? 0) : null;
    const currentQty = qtyByProduct.get(product.id) ?? 0;
    const candidate = Math.round((currentQty + delta) * 100) / 100;
    if (maxRescue !== null && delta > 0 && candidate > maxRescue) {
      showToast(`Dostępne maks. ${maxRescue} szt.`);
      return;
    }

    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== product.id) return i;
          const nextQty = Math.round((i.quantity + delta) * 100) / 100;
          return { ...i, quantity: nextQty };
        })
        .filter((i) => i.quantity > 0.001)
    );
  };

  const handleRemoveProduct = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleToggleFavorite = async (productId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
    try {
      const res = await fetch(`/api/favorites/${productId}/toggle`, {
        method: "POST",
      });
      const data = (await res.json()) as { favoriteProductIds?: string[] };
      if (res.ok && data.favoriteProductIds) {
        setFavoriteIds(data.favoriteProductIds);
      }
    } catch {
      // Keep optimistic state if offline
    }
  };

  const handleSelectStore = async (storeId: string) => {
    setStoreModalOpen(false);
    try {
      const res = await fetch("/api/profile/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId }),
      });
      const data = (await res.json()) as { profile?: UserProfile; error?: string };
      if (res.ok && data.profile) {
        setProfile(data.profile);
        const st = stores.find((s) => s.id === storeId);
        if (st) showToast(`Sklep odbioru: ${formatStoreLocality(st.name)}`);
      } else if (data.error) {
        showToast(data.error);
      }
    } catch {
      showToast("Nie udało się zapisać wybranego sklepu.");
    }
  };

  const handleSwitchFulfillmentMode = async (nextMode: FulfillmentMode) => {
    setProfile((prev) => ({ ...prev, fulfillmentMode: nextMode }));
    try {
      const res = await fetch("/api/profile/fulfillment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fulfillmentMode: nextMode,
          selectedDeliveryAddressId: selectedAddress?.id ?? null,
        }),
      });
      const data = (await res.json()) as { profile?: UserProfile; error?: string };
      if (res.ok && data.profile) {
        setProfile(data.profile);
      }
    } catch {
      showToast("Nie udało się zapisać trybu realizacji.");
    }
  };

  const handleSelectAddress = async (addressId: string) => {
    setAddressModalOpen(false);
    try {
      const res = await fetch("/api/profile/fulfillment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fulfillmentMode: "delivery",
          selectedDeliveryAddressId: addressId,
        }),
      });
      const data = (await res.json()) as { profile?: UserProfile; error?: string };
      if (res.ok && data.profile) {
        setProfile(data.profile);
        const addr = deliveryAddresses.find((a) => a.id === addressId);
        if (addr) showToast(`Adres dostawy: ${addr.street}`);
      }
    } catch {
      showToast("Nie udało się zmienić adresu dostawy.");
    }
  };

  const handleToggleCoupon = async (couponId: string) => {
    const target = coupons.find((c) => c.id === couponId);
    if (target?.isActive || target?.isRedeemed) return;

    try {
      const res = await fetch(`/api/coupons/${couponId}/toggle`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        coupons?: Coupon[];
        profile?: UserProfile;
        error?: string;
      };
      if (res.ok && data.coupons && data.profile) {
        setCoupons(data.coupons);
        setProfile(data.profile);
        const updated = data.coupons.find((c) => c.id === couponId);
        if (updated?.isActive) {
          showToast(`Aktywowano: ${updated.title}`);
        }
      } else if (data.error) {
        showToast(data.error);
      }
    } catch {
      showToast("Błąd aktualizacji kuponu.");
    }
  };

  const handleOrderCreated = (payload: {
    order: Order;
    profile: UserProfile;
    coupons: Coupon[];
    subscriptions?: CustomerSubscription[];
    products?: Product[];
  }) => {
    setOrders((prev) => [payload.order, ...prev]);
    if (payload.subscriptions) {
      setSubscriptions(payload.subscriptions);
    }
    if (payload.products) {
      setProducts(payload.products);
    }
    setProfile(payload.profile);
    setCoupons(payload.coupons);
    setCart([]);
    setCheckoutOpen(false);
    setActiveTab("zamowienia");
    setSelectedOrder(payload.order);
    showToast(`Zamówienie ${payload.order.orderNumber} złożone`);
  };

  const totalCartBadgeCount = cart.length;

  return (
    <div className="min-h-dvh w-full flex items-center justify-center bg-[#DFE5F0] sm:py-4">
      {/* Smartphone Chassis (desktop mockup) */}
      <div className="relative w-full h-dvh sm:h-[min(812px,93dvh)] sm:w-auto sm:aspect-[375/812] sm:min-w-[352px] sm:max-w-[384px] sm:rounded-[52px] sm:p-[10px] sm:bg-slate-900 sm:shadow-2xl sm:ring-1 sm:ring-white/20">
        {/* Hardware Side Buttons */}
        <div className="hidden sm:block absolute -left-[3px] top-28 w-[3px] h-6 bg-slate-700 rounded-l-sm" />
        <div className="hidden sm:block absolute -left-[3px] top-38 w-[3px] h-11 bg-slate-700 rounded-l-sm" />
        <div className="hidden sm:block absolute -left-[3px] top-52 w-[3px] h-11 bg-slate-700 rounded-l-sm" />
        <div className="hidden sm:block absolute -right-[3px] top-42 w-[3px] h-16 bg-slate-700 rounded-r-sm" />

        {/* Inner Smartphone Screen */}
        <div className="relative w-full h-full bg-[#F5F6F8] sm:rounded-[42px] flex flex-col overflow-hidden">
          {/* iOS Status Bar + Dynamic Island (desktop mockup) */}
          <div className="hidden sm:flex items-center justify-between px-6 pt-2.5 pb-1.5 bg-white text-slate-900 shrink-0 z-30 select-none">
            <span className="text-[11px] font-bold tracking-tight w-10 tabular-nums">9:41</span>
            <div className="w-[90px] h-[23px] rounded-full bg-slate-950 flex items-center justify-end pr-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-800 ring-1 ring-slate-700/60" />
            </div>
            <div className="flex items-center justify-end gap-1 text-[10px] font-bold w-10">
              <span>5G</span>
              <div className="w-4 h-2.5 rounded-[3px] border border-slate-900 p-[1px] flex items-center">
                <div className="w-full h-full bg-slate-900 rounded-[1px]" />
              </div>
            </div>
          </div>

          {/* App Viewport */}
          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Top Header */}
            <header className="bg-white px-4 pt-3 pb-3 border-b border-slate-200/75 shrink-0 z-20 space-y-2">
              {/* Row 1: Brand + Points & Cart */}
              <div className="flex items-center justify-between gap-3">
                <MotylekLogo compact />

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCardModalOpen(true)}
                    aria-label="Karta Motylek i punkty"
                    className="inline-flex items-center rounded-full bg-[#F5F6F8] border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#1B3B8C] tabular-nums cursor-pointer"
                  >
                    {profile.pointsBalance} pkt
                  </button>

                  <button
                    type="button"
                    onClick={() => setCheckoutOpen(true)}
                    aria-label="Otwórz koszyk"
                    className="relative w-9 h-9 rounded-full bg-[#F5F6F8] hover:bg-slate-200/70 text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4 stroke-[2.2]" />
                    {totalCartBadgeCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E32629] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {totalCartBadgeCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Row 2: Store Context Bar (full width, uncluttered) */}
              <button
                type="button"
                onClick={() => setStoreModalOpen(true)}
                aria-label={`Zmień sklep: ${formatStoreLocality(pickupStore.name)}`}
                className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#F5F6F8] hover:bg-slate-200/60 px-3 py-1.5 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#E32629] shrink-0" />
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    Twój sklep:
                  </span>
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {formatStoreLocality(pickupStore.name)}
                  </span>
                </div>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#1B3B8C] shrink-0">
                  Zmień
                  <ChevronDown className="w-3.5 h-3.5" />
                </span>
              </button>

              {/* Row 3: Dedicated Full-Width Search Row */}
              {(activeTab === "start" || activeTab === "oferta") && (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Szukaj produktu"
                      className="w-full rounded-full bg-[#F5F6F8] border border-slate-200/80 focus:bg-white focus:border-[#1B3B8C] outline-none pl-10 pr-4 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("oferta")}
                    aria-label="Otwórz produkty z gazetki"
                    className="w-9 h-9 rounded-full bg-[#E32629] hover:bg-[#c41c1f] text-white flex items-center justify-center shrink-0 cursor-pointer"
                    title="Produkty z gazetki"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                </div>
              )}
            </header>

            {/* Scrollable Content */}
            <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto px-4 pt-3.5 pb-32 space-y-4">
              {/* TAB 1: START / CATEGORIES VIEW */}
              {activeTab === "start" && startSubView === "categories" && (
                <CategoriesView
                  products={catalogProducts}
                  favoriteSet={favoriteSet}
                  qtyByProduct={qtyByProduct}
                  searchQuery={searchQuery}
                  selectedCategory={directoryCategory}
                  onSelectCategory={setDirectoryCategory}
                  onOpenLeaflet={() => {
                    setStartSubView("home");
                    setActiveTab("oferta");
                  }}
                  onBackToHome={() => {
                    setDirectoryCategory(null);
                    setStartSubView("home");
                  }}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenDetail={setDetailProduct}
                  onAddProduct={handleAddProduct}
                  onChangeQty={handleChangeQty}
                />
              )}

              {activeTab === "start" && startSubView === "home" && (
                <>
                  {/* Active Pickup Order Notification */}
                  {activeOrders.length > 0 && (() => {
                    const pendingOrder = activeOrders[0];
                    const isDeliveryOrder = pendingOrder.fulfillmentMode === "delivery";
                    const statusStyle =
                      pendingOrder.status === "ready"
                        ? { dot: "bg-emerald-500", text: "text-emerald-700", headline: "Zamówienie czeka w sklepie" }
                        : pendingOrder.status === "in_delivery"
                          ? { dot: "bg-[#1B3B8C]", text: "text-[#1B3B8C]", headline: "Kurier jedzie z zakupami" }
                          : pendingOrder.status === "preparing"
                            ? {
                                dot: "bg-amber-500",
                                text: "text-amber-700",
                                headline: isDeliveryOrder ? "Pakujemy dostawę" : "Pakujemy Twoje zakupy",
                              }
                            : {
                                dot: "bg-[#1B3B8C]",
                                text: "text-[#1B3B8C]",
                                headline: "Zamówienie przyjęte",
                              };

                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(pendingOrder)}
                        className="w-full text-left rounded-2xl bg-white border border-slate-200/90 hover:border-[#1B3B8C]/40 overflow-hidden transition-colors cursor-pointer"
                      >
                        <div className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${statusStyle.dot}`} />
                              <span className={statusStyle.text}>
                                {STATUS_BADGE[pendingOrder.status].label}
                              </span>
                              <span className="text-slate-400 font-medium tabular-nums">
                                · {pendingOrder.orderNumber}
                              </span>
                            </div>
                            <p className="text-[15px] font-bold text-slate-900 mt-1 leading-snug">
                              {statusStyle.headline}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 truncate tabular-nums">
                              {isDeliveryOrder && pendingOrder.deliveryAddressText
                                ? pendingOrder.deliveryAddressText
                                : formatStoreLocality(pendingOrder.storeName)}{" "}
                              · {pendingOrder.pickupSlot}
                            </p>
                          </div>

                          {isDeliveryOrder ? (
                            <div className="shrink-0 rounded-xl bg-[#EEF2FF] border border-[#1B3B8C]/15 px-3 py-1.5 text-center min-w-[76px]">
                              <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#1B3B8C]">
                                {pendingOrder.leaveAtDoor ? "Bez kontaktu" : "Dostawa"}
                              </span>
                              <span className="block text-xs font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
                                {pendingOrder.leaveAtDoor
                                  ? "Pod drzwiami"
                                  : `~${pendingOrder.courierEtaMinutes ?? 25} min`}
                              </span>
                            </div>
                          ) : (
                            <div className="shrink-0 rounded-xl bg-[#F5F6F8] border border-slate-200/80 px-3 py-1.5 text-center">
                              <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                                PIN
                              </span>
                              <span className="block font-mono text-base font-bold tracking-widest text-slate-900 tabular-nums leading-tight mt-0.5">
                                {pendingOrder.pickupPin}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="border-t border-slate-100 bg-[#FAFBFD] px-3.5 py-2 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                            {isDeliveryOrder ? (
                              <Truck className="w-3.5 h-3.5 text-[#1B3B8C]" />
                            ) : (
                              <PackageCheck className="w-3.5 h-3.5 text-[#1B3B8C]" />
                            )}
                            {isDeliveryOrder ? "Śledzenie kuriera na mapie" : "Odbiór na PIN w sklepie"}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#E32629]">
                            {isDeliveryOrder ? "Śledź" : "Szczegóły"}
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })()}

                  {/* Circular Categories Row */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">Kategorie</h2>
                      <button
                        type="button"
                        onClick={() => openCategoriesView(null)}
                        className="text-xs font-semibold text-[#1B3B8C] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        Więcej
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
                      {visibleStartCategories.map((cat) => {
                        const active = categoryFilter === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              if (cat.id === "leaflet") {
                                setActiveTab("oferta");
                                return;
                              }
                              setCategoryFilter(cat.id);
                            }}
                            className="shrink-0 flex flex-col items-center gap-1.5 w-[62px] cursor-pointer"
                          >
                            <div
                              className={`w-13 h-13 rounded-full overflow-hidden flex items-center justify-center transition-colors border-2 ${
                                active
                                  ? "bg-[#FFF5F5] border-[#E32629]"
                                  : "bg-white border-slate-200/80 hover:border-slate-300"
                              }`}
                            >
                              {cat.id === "favorites" ? (
                                <Heart
                                  className={`w-5 h-5 ${
                                    active
                                      ? "fill-[#E32629] text-[#E32629]"
                                      : "text-[#E32629]"
                                  }`}
                                />
                              ) : (
                                <ProductVisual
                                  visualKey={cat.visualKey ?? "bread-roll"}
                                  className="w-full h-full"
                                />
                              )}
                            </div>
                            <span
                              className={`text-[11px] leading-tight text-center line-clamp-2 ${
                                active
                                  ? "font-semibold text-[#E32629]"
                                  : "font-medium text-slate-600"
                              }`}
                            >
                              {cat.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Short-Expiry Mystery Rescue Packs immediately visible on Start */}
                  <RescueFoodSection
                    products={rescueProducts}
                    qtyByProduct={qtyByProduct}
                    onOpenDetail={setDetailProduct}
                    onAdd={handleAddProduct}
                    onChangeQty={handleChangeQty}
                  />

                  {/* Product Grid */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold text-slate-900">
                          {categoryFilter === "all"
                            ? "Oferta"
                            : CIRCULAR_CATEGORIES.find((c) => c.id === categoryFilter)?.label}
                        </h2>
                        {categoryFilter !== "all" && (
                          <button
                            type="button"
                            onClick={() => setCategoryFilter("all")}
                            className="text-[11px] font-semibold text-[#1B3B8C] hover:underline cursor-pointer"
                          >
                            Wszystkie
                          </button>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-400 tabular-nums">
                        {filteredProducts.length} poz.
                      </span>
                    </div>

                    {filteredProducts.length === 0 ? (
                      <div className="rounded-2xl bg-white border border-slate-200/80 p-8 text-center text-xs text-slate-500 space-y-3">
                        <p>
                          {categoryFilter === "favorites"
                            ? "Brak ulubionych produktów w stałej ofercie. Dotknij ikony serca na produkcie, aby go zapisać."
                            : "Brak produktów w stałej ofercie spełniających kryteria wyszukiwania."}
                        </p>
                        {searchQuery.trim().length > 0 && leafletProducts.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab("oferta")}
                            className="px-4 py-2 rounded-full bg-[#E32629] text-white text-xs font-semibold cursor-pointer"
                          >
                            Zobacz promocje w Gazetce ({leafletProducts.length})
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {filteredProducts.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            quantity={qtyByProduct.get(product.id) ?? 0}
                            isFavorite={favoriteSet.has(product.id)}
                            onToggleFavorite={handleToggleFavorite}
                            onOpenDetail={setDetailProduct}
                            onAdd={handleAddProduct}
                            onChangeQty={handleChangeQty}
                          />
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Subscription Boxes under Oferta */}
                  {subscriptionBoxes.length > 0 && (
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">
                            Boxy subskrypcyjne
                          </h2>
                          <p className="text-[11px] text-slate-500">
                            Świeże zestawy z cykliczną realizacją
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold tabular-nums">
                          -10% w planie
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {subscriptionBoxes.map((box) => {
                          const subPrice = Math.round(box.promoPrice * 0.9 * 100) / 100;
                          const cartBox = cart.find((i) => i.productId === box.id);
                          return (
                            <div
                              key={box.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setActiveBoxModal(box)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setActiveBoxModal(box);
                                }
                              }}
                              className="rounded-2xl bg-white border border-slate-200/80 hover:border-[#1B3B8C]/40 p-3 flex items-center gap-3 transition-colors cursor-pointer"
                            >
                              <div className="w-20 h-20 rounded-xl bg-[#F5F6F8] border border-slate-200/60 overflow-hidden shrink-0">
                                <ProductVisual
                                  visualKey={box.visualKey}
                                  className="w-full h-full"
                                />
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1.5">
                                  <h3 className="text-sm font-bold text-slate-900 truncate">
                                    {box.name}
                                  </h3>
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0 tabular-nums">
                                    -10%
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">
                                  {box.boxContents?.slice(0, 3).join(" · ") ?? box.subtitle}
                                </p>

                                <div className="mt-2 flex items-end justify-between gap-2">
                                  <div className="min-w-0 tabular-nums leading-tight">
                                    <span className="block text-[10px] text-slate-400 line-through whitespace-nowrap">
                                      {formatPln(box.promoPrice)}
                                    </span>
                                    <span className="block text-sm font-bold text-[#1B3B8C] whitespace-nowrap mt-0.5">
                                      od {formatPln(subPrice)}
                                    </span>
                                  </div>

                                  <span className="px-3 py-1.5 rounded-full bg-[#1B3B8C] text-white text-[11px] font-semibold shrink-0 whitespace-nowrap">
                                    {cartBox ? "W koszyku" : "Wybierz plan"}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </>
              )}

              {/* TAB 2: PRODUKTY Z GAZETKI */}
              {activeTab === "oferta" && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Produkty z gazetki
                      </h2>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Oferta ważna 28.11–11.12.2026
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-400 tabular-nums">
                      {leafletProducts.length} poz.
                    </span>
                  </div>

                  {leafletProducts.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-8 text-center text-xs text-slate-500 space-y-3">
                      <p>Brak produktów z gazetki pasujących do wyszukiwania.</p>
                      {searchQuery.trim().length > 0 && regularSearchCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("start");
                            setStartSubView("home");
                          }}
                          className="px-4 py-2 rounded-full bg-[#1B3B8C] text-white text-xs font-semibold cursor-pointer"
                        >
                          Zobacz w stałej ofercie ({regularSearchCount})
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {leafletProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          quantity={qtyByProduct.get(product.id) ?? 0}
                          isFavorite={favoriteSet.has(product.id)}
                          onToggleFavorite={handleToggleFavorite}
                          onOpenDetail={setDetailProduct}
                          onAdd={handleAddProduct}
                          onChangeQty={handleChangeQty}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: KUPONY (Żappka-style Coupon Zone) */}
              {activeTab === "kupony" && (
                <CouponsView
                  coupons={coupons}
                  products={products}
                  pointsBalance={profile.pointsBalance}
                  onToggleCoupon={handleToggleCoupon}
                  onOpenCardModal={() => setCardModalOpen(true)}
                />
              )}

              {/* TAB 4: ZAMÓWIENIA / ODBIÓR (Grouped Native Lists) */}
              {activeTab === "zamowienia" && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Twoje zamówienia
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Odbiór w sklepie, dostawy pod adres oraz aktywne subskrypcje.
                    </p>
                  </div>

                  {/* Subscriptions */}
                  {subscriptions.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#1B3B8C] px-1 flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5" />
                        Moje subskrypcje ({subscriptions.filter((s) => s.status === "active").length})
                      </h3>
                      <div className="space-y-2.5">
                        {[...subscriptions]
                          .sort((a, b) =>
                            a.status === b.status ? 0 : a.status === "active" ? -1 : 1
                          )
                          .map((sub) => {
                            const isActive = sub.status === "active";
                            const allowDayChange =
                              isActive && canChangeSubscriptionWeekday(sub.frequency);
                            return (
                              <div
                                key={sub.id}
                                className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-2.5"
                              >
                                <div className="flex items-start gap-3">
                                  <div className="w-12 h-12 rounded-xl bg-[#F5F6F8] border border-slate-200/70 overflow-hidden shrink-0">
                                    <ProductVisual
                                      visualKey={sub.visualKey}
                                      className="w-full h-full"
                                    />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-sm font-bold text-slate-900 truncate">
                                        {sub.boxName}
                                      </p>
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                                          isActive
                                            ? "bg-emerald-50 text-emerald-700"
                                            : "bg-slate-100 text-slate-600"
                                        }`}
                                      >
                                        {isActive ? "Aktywna" : "Zakończona"}
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                                      {SUBSCRIPTION_FREQUENCY_LABEL[sub.frequency]} · {sub.preferredWeekday} ·{" "}
                                      <strong className="text-slate-800">{formatPln(sub.unitPrice)}</strong>
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5 truncate tabular-nums">
                                      {isActive
                                        ? `Następna: ${sub.nextDeliveryDate.split("-").reverse().join(".")} · `
                                        : ""}
                                      {sub.fulfillmentMode === "delivery" && sub.deliveryAddressText
                                        ? sub.deliveryAddressText
                                        : formatStoreLocality(sub.storeName)}
                                    </p>
                                  </div>
                                </div>

                                {allowDayChange && (
                                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                                    <p className="text-[11px] font-medium text-slate-500">
                                      Zmień dzień dostawy
                                    </p>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      {SUBSCRIPTION_WEEKDAYS.map((day) => {
                                        const selected = sub.preferredWeekday === day;
                                        return (
                                          <button
                                            key={day}
                                            type="button"
                                            onClick={() =>
                                              handleChangeSubscriptionWeekday(sub.id, day)
                                            }
                                            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                              selected
                                                ? "bg-[#1B3B8C] text-white"
                                                : "bg-[#F5F6F8] text-slate-700 hover:bg-slate-200/70"
                                            }`}
                                          >
                                            {day}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {!isActive && (
                                  <div className="flex justify-end pt-2 border-t border-slate-100">
                                    <button
                                      type="button"
                                      onClick={() => handleBuyNewSubscription(sub.boxProductId)}
                                      className="h-8 px-3 rounded-lg bg-[#1B3B8C] hover:bg-[#162f72] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      Wykup nową
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {orders.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-8 text-center">
                      <ClipboardList className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-800">Brak zamówień</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Dodaj produkty do koszyka i opłać zamówienie z odbiorem w sklepie lub dostawą pod adres.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("start");
                          setStartSubView("home");
                        }}
                        className="mt-4 h-9 px-4 rounded-xl bg-[#E32629] hover:bg-[#c41c1f] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Przejdź do oferty
                      </button>
                    </div>
                  ) : (
                    <>
                      {activeOrders.length > 0 && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-semibold text-slate-500 px-1">
                            Aktywne ({activeOrders.length})
                          </h3>
                          <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                            {activeOrders.map((order) => (
                              <button
                                key={order.id}
                                type="button"
                                onClick={() => setSelectedOrder(order)}
                                className="w-full text-left p-3.5 hover:bg-slate-50 transition-colors space-y-1.5 cursor-pointer"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-bold text-slate-900 tabular-nums inline-flex items-center gap-1.5">
                                    {order.fulfillmentMode === "delivery" && (
                                      <Truck className="w-3.5 h-3.5 text-[#E32629]" />
                                    )}
                                    {order.orderNumber}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                      STATUS_BADGE[order.status].className
                                    }`}
                                  >
                                    {STATUS_BADGE[order.status].label}
                                  </span>
                                </div>
                                <p className="text-xs font-medium text-slate-700 truncate">
                                  {order.fulfillmentMode === "delivery" && order.deliveryAddressText
                                    ? `Dostawa: ${order.deliveryAddressText}`
                                    : order.storeName}
                                </p>
                                <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                                  <span>
                                    {order.fulfillmentMode === "delivery" && order.leaveAtDoor ? (
                                      "Bez kontaktu · "
                                    ) : (
                                      <>
                                        PIN <strong className="text-slate-900">{order.pickupPin}</strong> ·{" "}
                                      </>
                                    )}
                                    {order.pickupSlot}
                                  </span>
                                  <span className="font-bold text-slate-900">
                                    {formatPln(order.finalTotal)}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {pastOrders.length > 0 && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-semibold text-slate-500 px-1">
                            Historia ({pastOrders.length})
                          </h3>
                          <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                            {pastOrders.map((order) => (
                              <button
                                key={order.id}
                                type="button"
                                onClick={() => setSelectedOrder(order)}
                                className="w-full text-left px-3.5 py-3 hover:bg-slate-50 transition-colors space-y-1 cursor-pointer tabular-nums"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-semibold text-slate-900 truncate">
                                    {order.orderNumber} ·{" "}
                                    {order.fulfillmentMode === "delivery" && order.deliveryAddressText
                                      ? order.deliveryAddressText
                                      : formatStoreLocality(order.storeName)}
                                  </span>
                                  <span className="text-xs font-bold text-slate-900 shrink-0 ml-2">
                                    {formatPln(order.finalTotal)}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {order.fulfillmentMode === "delivery" ? "Dostarczone" : "Odebrane"} · +
                                  {order.pointsEarned} pkt
                                </p>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </main>

            {/* Toast Notification */}
            {toast && (
              <div className="fixed sm:absolute bottom-36 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-medium shadow-md whitespace-nowrap">
                {toast}
              </div>
            )}

            {/* Floating Cart Pill */}
            {totalCartBadgeCount > 0 && (
              <div className="absolute bottom-[94px] left-4 right-4 z-30">
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(true)}
                  className="w-full rounded-full bg-[#1B3B8C] hover:bg-[#162f72] text-white px-4 py-2.5 shadow-lg flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#E32629] flex items-center justify-center text-xs font-bold shrink-0 tabular-nums">
                      {totalCartBadgeCount}
                    </span>
                    <div className="text-left leading-tight min-w-0">
                      <p className="text-xs font-semibold truncate">
                        Przejdź do koszyka
                      </p>
                      {pricing.totalSavings > 0 && (
                        <p className="text-[10px] text-white/80 truncate tabular-nums">
                          Oszczędzasz {formatPln(pricing.totalSavings)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-bold text-sm shrink-0 whitespace-nowrap ml-2 tabular-nums">
                    <span>{formatPln(pricing.itemsFinalTotal)}</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </button>
              </div>
            )}

            {/* 5-Slot Bottom Navigation with Central Żappka-style Scan Signet */}
            <div className="px-3 pb-2.5 pt-1 bg-[#F5F6F8] shrink-0 z-20">
              <nav className="relative bg-white rounded-2xl border border-slate-200/80 shadow-sm px-1.5 py-1.5 grid grid-cols-5 items-center">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("start");
                    setStartSubView("home");
                  }}
                  className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
                    activeTab === "start" ? "text-[#E32629]" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Home className={`w-5 h-5 ${activeTab === "start" ? "stroke-[2.3]" : "stroke-[1.9]"}`} />
                  <span className={`text-[10px] mt-0.5 ${activeTab === "start" ? "font-bold" : "font-medium"}`}>
                    Start
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("oferta")}
                  className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
                    activeTab === "oferta" ? "text-[#E32629]" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Tag className={`w-5 h-5 ${activeTab === "oferta" ? "stroke-[2.3]" : "stroke-[1.9]"}`} />
                  <span className={`text-[10px] mt-0.5 ${activeTab === "oferta" ? "font-bold" : "font-medium"}`}>
                    Gazetka
                  </span>
                </button>

                {/* Central Żappka-style Signet (clean flat brand red) */}
                <div className="flex flex-col items-center justify-center relative">
                  <button
                    type="button"
                    onClick={() => setCardModalOpen(true)}
                    aria-label="Sygnet Motylka — Skanuj kod lojalnościowy w sklepie"
                    className="-mt-6 w-14 h-14 rounded-full bg-[#E32629] hover:bg-[#c41c1f] border-[4px] border-white shadow-md flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                  >
                    <div className="bg-white rounded-full p-1">
                      <ButterflyIcon className="w-7 h-7" />
                    </div>
                  </button>
                  <span className="text-[10px] font-bold text-[#1B3B8C] mt-0.5 leading-none">
                    Skanuj
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab("kupony")}
                  className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
                    activeTab === "kupony" ? "text-[#E32629]" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Ticket className={`w-5 h-5 ${activeTab === "kupony" ? "stroke-[2.3]" : "stroke-[1.9]"}`} />
                  <span className={`text-[10px] mt-0.5 ${activeTab === "kupony" ? "font-bold" : "font-medium"}`}>
                    Kupony
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("zamowienia")}
                  className={`relative flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
                    activeTab === "zamowienia"
                      ? "text-[#E32629]"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <div className="relative">
                    <ClipboardList
                      className={`w-5 h-5 ${activeTab === "zamowienia" ? "stroke-[2.3]" : "stroke-[1.9]"}`}
                    />
                    {activeOrders.length > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#1B3B8C] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {activeOrders.length}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] mt-0.5 ${
                      activeTab === "zamowienia" ? "font-bold" : "font-medium"
                    }`}
                  >
                    Zamówienia
                  </span>
                </button>
              </nav>
            </div>

            {/* Modals */}
            <StoreSelectorModal
              isOpen={storeModalOpen}
              stores={stores}
              selectedStoreId={pickupStore.id}
              onSelect={handleSelectStore}
              onClose={() => setStoreModalOpen(false)}
            />

            <DeliveryAddressModal
              isOpen={addressModalOpen}
              addresses={deliveryAddresses}
              stores={stores}
              selectedAddressId={selectedAddress?.id ?? null}
              onSelect={handleSelectAddress}
              onAddressesUpdated={(nextAddresses, nextId) => {
                setDeliveryAddresses(nextAddresses);
                setProfile((prev) => ({
                  ...prev,
                  fulfillmentMode: "delivery",
                  selectedDeliveryAddressId: nextId,
                }));
              }}
              onClose={() => setAddressModalOpen(false)}
            />

            <LoyaltyCardModal
              isOpen={cardModalOpen}
              profile={profile}
              onClose={() => setCardModalOpen(false)}
            />

            <ProductDetailModal
              product={detailProduct}
              relatedProducts={relatedForDetail}
              cartQuantity={detailProduct ? qtyByProduct.get(detailProduct.id) ?? 0 : 0}
              isFavorite={detailProduct ? favoriteSet.has(detailProduct.id) : false}
              onToggleFavorite={handleToggleFavorite}
              onSelectProduct={setDetailProduct}
              onSetCartQty={handleSetProductQty}
              onBuyNow={handleBuyNow}
              onClose={() => setDetailProduct(null)}
            />

            <CheckoutModal
              isOpen={checkoutOpen}
              pricing={pricing}
              fulfillmentMode={fulfillmentMode}
              selectedStore={checkoutStore}
              selectedAddress={selectedAddress}
              profile={profile}
              onChangeQty={handleChangeQty}
              onChangeBoxFrequency={handleChangeCartBoxFrequency}
              onRemoveProduct={handleRemoveProduct}
              onChangeFulfillmentMode={handleSwitchFulfillmentMode}
              onOpenStoreSelector={() => setStoreModalOpen(true)}
              onOpenAddressSelector={() => setAddressModalOpen(true)}
              onOrderCreated={handleOrderCreated}
              onClose={() => setCheckoutOpen(false)}
            />

            <SubscriptionBoxModal
              box={activeBoxModal}
              initialFrequency={
                activeBoxModal
                  ? cart.find((i) => i.productId === activeBoxModal.id)?.subscriptionFrequency ??
                    "weekly"
                  : "weekly"
              }
              initialWeekday={
                activeBoxModal
                  ? cart.find((i) => i.productId === activeBoxModal.id)?.preferredWeekday ??
                    "Piątek"
                  : "Piątek"
              }
              onAddBox={handleAddSubscriptionBox}
              onOrderNow={handleOrderBoxNow}
              onClose={() => setActiveBoxModal(null)}
            />

            <OrderDetailModal
              order={selectedOrder}
              onOrderSynced={handleOrderSynced}
              onClose={() => setSelectedOrder(null)}
            />
          </div>

          {/* iOS Home Indicator (desktop mockup) */}
          <div className="hidden sm:flex justify-center py-1.5 bg-[#F5F6F8] shrink-0">
            <div className="w-28 h-1 rounded-full bg-slate-900/20" />
          </div>
        </div>
      </div>
    </div>
  );
}
