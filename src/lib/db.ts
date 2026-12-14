import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  calculateCartPricing,
  getSubscriptionDiscountPercent,
  MIN_DELIVERY_ORDER_PLN,
} from "./pricing";
import {
  SubscriptionUpdatePatch,
  validateSubscriptionUpdate,
} from "./subscriptions";
import { computeDeliveryTrackingSnapshot } from "./tracking";
import {
  BootstrapPayload,
  CartItemInput,
  Coupon,
  CustomerSubscription,
  DeliveryAddress,
  DeliveryTrackingSnapshot,
  FulfillmentMode,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  Store,
  SubscriptionFrequency,
  SubscriptionStatus,
  TrackingPoint,
  UserProfile,
} from "./types";

const globalForDb = globalThis as unknown as {
  __motylekDb?: DatabaseSync;
};

function resolveDbPath(): string {
  if (process.env.VERCEL) {
    const tmpDir = path.join(os.tmpdir(), "motylek-data");
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, "motylek.db");
  }

  const dataDir = path.join(process.cwd(), "data");
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    return path.join(dataDir, "motylek.db");
  } catch {
    const tmpDir = path.join(os.tmpdir(), "motylek-data");
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, "motylek.db");
  }
}

function getDb(): DatabaseSync {
  if (globalForDb.__motylekDb) {
    return globalForDb.__motylekDb;
  }

  const dbPath = resolveDbPath();

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA busy_timeout = 5000;");
  try {
    db.exec("PRAGMA journal_mode = WAL;");
  } catch {
    // Fallback gracefully on filesystems without WAL support
  }
  db.exec("PRAGMA foreign_keys = ON;");

  initializeSchema(db);
  seedDatabase(db);
  syncRegularCatalogProducts(db);
  syncSubscriptionBoxes(db);
  syncRescueProducts(db);
  syncCouponCopy(db);
  seedDeliveryAddressesIfEmpty(db);
  seedDemoReadyOrderIfEmpty(db);

  globalForDb.__motylekDb = db;
  return db;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stores (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      lat REAL NOT NULL DEFAULT 52.2286,
      lng REAL NOT NULL DEFAULT 21.0119,
      distance_km REAL NOT NULL,
      open_hours TEXT NOT NULL,
      prep_minutes INTEGER NOT NULL,
      is_open INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      category TEXT NOT NULL,
      unit_type TEXT NOT NULL,
      unit_label TEXT NOT NULL,
      step REAL NOT NULL,
      min_qty REAL NOT NULL,
      promo_price REAL NOT NULL,
      regular_price REAL NOT NULL,
      is_leaflet INTEGER NOT NULL DEFAULT 1,
      is_age_restricted INTEGER NOT NULL DEFAULT 0,
      visual_key TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      badge TEXT NOT NULL,
      points_cost INTEGER NOT NULL DEFAULT 0,
      rule_type TEXT NOT NULL,
      target_category TEXT,
      target_product_id TEXT,
      discount_percent REAL,
      min_qty REAL,
      promo_unit_price REAL,
      min_cart_total REAL,
      amount_off REAL,
      valid_until TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      is_redeemed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      card_number TEXT NOT NULL,
      qr_code_value TEXT NOT NULL,
      points_balance INTEGER NOT NULL DEFAULT 0,
      selected_store_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      store_id TEXT NOT NULL,
      store_name TEXT NOT NULL,
      store_address TEXT NOT NULL,
      pickup_slot TEXT NOT NULL,
      pickup_pin TEXT NOT NULL,
      qr_payload TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      status TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount_total REAL NOT NULL,
      final_total REAL NOT NULL,
      points_earned INTEGER NOT NULL,
      points_spent INTEGER NOT NULL,
      requires_age_check INTEGER NOT NULL DEFAULT 0,
      age_verified_confirmed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      brand TEXT NOT NULL,
      unit_label TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit_price REAL NOT NULL,
      line_total REAL NOT NULL,
      is_age_restricted INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favorites (
      product_id TEXT PRIMARY KEY
    );

    CREATE TABLE IF NOT EXISTS delivery_addresses (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      street TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      city TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      nearest_store_id TEXT NOT NULL,
      distance_km REAL NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      box_product_id TEXT NOT NULL,
      box_name TEXT NOT NULL,
      visual_key TEXT NOT NULL,
      frequency TEXT NOT NULL,
      preferred_weekday TEXT NOT NULL,
      fulfillment_mode TEXT NOT NULL,
      store_id TEXT NOT NULL,
      store_name TEXT NOT NULL,
      delivery_address_text TEXT,
      unit_price REAL NOT NULL,
      discount_percent INTEGER NOT NULL,
      next_delivery_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      last_order_id TEXT,
      created_at TEXT NOT NULL
    );
  `);

  ensureColumn(db, "products", "is_subscription_box", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "products", "box_contents_json", "TEXT");
  ensureColumn(db, "products", "is_rescue_item", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "products", "expiry_label", "TEXT");
  ensureColumn(db, "products", "rescue_stock", "INTEGER");

  ensureColumn(db, "user_profile", "fulfillment_mode", "TEXT NOT NULL DEFAULT 'pickup'");
  ensureColumn(db, "user_profile", "selected_delivery_address_id", "TEXT");

  ensureColumn(db, "orders", "fulfillment_mode", "TEXT NOT NULL DEFAULT 'pickup'");
  ensureColumn(db, "orders", "delivery_fee", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "orders", "delivery_address_text", "TEXT");
  ensureColumn(db, "orders", "delivery_notes", "TEXT");
  ensureColumn(db, "orders", "leave_at_door", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "orders", "courier_name", "TEXT");
  ensureColumn(db, "orders", "courier_eta_minutes", "INTEGER");
  ensureColumn(db, "orders", "courier_vehicle", "TEXT");
  ensureColumn(db, "orders", "store_lat", "REAL");
  ensureColumn(db, "orders", "store_lng", "REAL");
  ensureColumn(db, "orders", "delivery_lat", "REAL");
  ensureColumn(db, "orders", "delivery_lng", "REAL");
  ensureColumn(db, "orders", "route_points_json", "TEXT");
}

function ensureColumn(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string
): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((col) => col.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function seedDatabase(db: DatabaseSync): void {
  const storeCountRow = db.prepare("SELECT COUNT(*) AS count FROM stores").get() as {
    count: number;
  };
  if (storeCountRow.count > 0) {
    return;
  }

  const stores: Store[] = [
    {
      id: "store-wielgolas",
      name: "Motylek Market Wielgolas",
      address: "ul. Mińska 17",
      city: "05-334 Wielgolas",
      lat: 52.036,
      lng: 21.721,
      distanceKm: 0.6,
      openHours: "06:00 – 21:00",
      prepMinutes: 12,
      isOpen: true,
    },
    {
      id: "store-grzebowilk",
      name: "Motylek Market Grzebowilk",
      address: "ul. Mazowiecka 9",
      city: "05-332 Grzebowilk",
      lat: 52.1156,
      lng: 21.5414,
      distanceKm: 4.2,
      openHours: "06:00 – 21:00",
      prepMinutes: 15,
      isOpen: true,
    },
    {
      id: "store-rudno",
      name: "Motylek Market 3 Rudno",
      address: "ul. Sportowa 1",
      city: "05-340 Rudno",
      lat: 52.083,
      lng: 21.5,
      distanceKm: 6.4,
      openHours: "06:00 – 21:00",
      prepMinutes: 15,
      isOpen: true,
    },
    {
      id: "store-posiadaly",
      name: "Motylek Market 4 Posiadały",
      address: "Posiadały 45",
      city: "05-319 Posiadały",
      lat: 52.1031,
      lng: 21.7189,
      distanceKm: 7.5,
      openHours: "06:00 – 21:00",
      prepMinutes: 15,
      isOpen: true,
    },
    {
      id: "store-gliniak",
      name: "Motylek Market 5 Gliniak",
      address: "ul. Mazowiecka 97",
      city: "05-300 Gliniak",
      lat: 52.1578,
      lng: 21.5592,
      distanceKm: 9.8,
      openHours: "06:00 – 21:00",
      prepMinutes: 15,
      isOpen: true,
    },
    {
      id: "store-marianka",
      name: "Motylek Market 6 Marianka",
      address: "ul. Wspólna 16",
      city: "05-300 Marianka",
      lat: 52.1514,
      lng: 21.5825,
      distanceKm: 11.2,
      openHours: "06:00 – 21:00",
      prepMinutes: 15,
      isOpen: true,
    },
    {
      id: "store-stanislawow",
      name: "Motylek Market 7 Stanisławów",
      address: "ul. Rynek 24",
      city: "05-304 Stanisławów",
      lat: 52.2908,
      lng: 21.5486,
      distanceKm: 18.4,
      openHours: "06:00 – 21:00",
      prepMinutes: 18,
      isOpen: true,
    },
    {
      id: "store-kolbiel",
      name: "Motylek Market Kołbiel",
      address: "ul. Armii Krajowej 22",
      city: "05-340 Kołbiel",
      lat: 52.0644,
      lng: 21.4833,
      distanceKm: 14.9,
      openHours: "06:00 – 21:00",
      prepMinutes: 15,
      isOpen: true,
    },
  ];

  const insertStore = db.prepare(`
    INSERT INTO stores (id, name, address, city, lat, lng, distance_km, open_hours, prep_minutes, is_open)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of stores) {
    insertStore.run(
      s.id,
      s.name,
      s.address,
      s.city,
      s.lat,
      s.lng,
      s.distanceKm,
      s.openHours,
      s.prepMinutes,
      s.isOpen ? 1 : 0
    );
  }

  const products: Product[] = [
    {
      id: "prod-rycki-edam",
      name: "Rycki Edam",
      brand: "RYKI",
      subtitle: "Ser żółty z dziurami, na wagę",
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
      description: "Klasyczny polski ser podpuszczkowy dojrzewający z Ryk, krojony ze świeżego bloku na życzenie.",
    },
    {
      id: "prod-ser-gouda",
      name: "Ser Gouda 150g",
      brand: "MLEKPOL",
      subtitle: "W plastrach, opakowanie 150g",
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
      accentColor: "#16A34A",
      description: "Delikatny ser Gouda w plastrach, opakowanie 150 g.",
    },
    {
      id: "prod-bianka-piers",
      name: "Bianka pierś gotowana z indyka",
      brand: "INDYKPOL",
      subtitle: "Delikatna wędlina drobiowa, na wagę",
      category: "wedliny-i-sery",
      unitType: "kg",
      unitLabel: "zł / kg",
      step: 0.25,
      minQty: 0.25,
      promoPrice: 29.99,
      regularPrice: 34.99,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "turkey-ham",
      accentColor: "#1B3B8C",
      description: "Chuda pierś gotowana z indyka marki Indykpol. Świeżo krojona przed odbiorem w sklepie.",
    },
    {
      id: "prod-pasztet-bialy",
      name: "Pasztet biały",
      brand: "PEKPOL",
      subtitle: "Pieczony tradycyjny, na wagę",
      category: "wedliny-i-sery",
      unitType: "kg",
      unitLabel: "zł / kg",
      step: 0.25,
      minQty: 0.25,
      promoPrice: 27.99,
      regularPrice: 35.99,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "pate",
      accentColor: "#B45309",
      description: "Aromatyczny pasztet biały Pekpol o kremowej konsystencji i złocistej skórce.",
    },
    {
      id: "prod-poledwica-sopocka",
      name: "Polędwica sopocka",
      brand: "JBB",
      subtitle: "Wędzona tradycyjnie, na wagę",
      category: "wedliny-i-sery",
      unitType: "kg",
      unitLabel: "zł / kg",
      step: 0.25,
      minQty: 0.25,
      promoPrice: 24.99,
      regularPrice: 28.99,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "sopocka",
      accentColor: "#DC2626",
      description: "Wędzona tradycyjnie polędwica sopocka JBB, krojona na wagę.",
    },
    {
      id: "prod-poledwica-warzywa",
      name: "Polędwica z warzywami",
      brand: "JBB",
      subtitle: "Z papryką i groszkiem, na wagę",
      category: "wedliny-i-sery",
      unitType: "kg",
      unitLabel: "zł / kg",
      step: 0.25,
      minQty: 0.25,
      promoPrice: 13.99,
      regularPrice: 16.99,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "veggie-ham",
      accentColor: "#E11D48",
      description: "Wędlina wieprzowa z dodatkiem papryki i groszku, krojona na wagę.",
    },
    {
      id: "prod-warka",
      name: "Piwo Warka puszka 0,5l",
      brand: "WARKA CLASSIC",
      subtitle: "Jasne pełne, puszka 0,5l (18+)",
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
      description: "Nie sprzedajemy alkoholu nieletnim. Przy odbiorze osobistym w sklepie wymagany jest dokument tożsamości.",
    },
    {
      id: "prod-ryz-britta",
      name: "Ryż biały Britta 4x100g",
      brand: "BRITTA",
      subtitle: "Wygodne woreczki do gotowania, 400g",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 3.49,
      regularPrice: 5.29,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "rice-britta",
      accentColor: "#92400E",
      description: "Długoziarnisty ryż biały w czterech porcjowanych woreczkach po 100g.",
    },
    {
      id: "prod-przyprawy-kamis",
      name: "Przyprawy Kamis (zestaw 2 szt.)",
      brand: "KAMIS",
      subtitle: "Pieprz czarny + Kurczak złocisty",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 3.19,
      regularPrice: 5.78,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "spices-kamis",
      accentColor: "#15803D",
      description: "Zestaw 2 przypraw Kamis: pieprz czarny mielony oraz przyprawa do kurczaka złocistego.",
    },
    {
      id: "prod-kamis-pieprz",
      name: "Kamis Pieprz czarny mielony",
      brand: "KAMIS",
      subtitle: "Torebka 20 g",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 1.69,
      regularPrice: 2.89,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "kamis-pieprz",
      accentColor: "#15803D",
      description: "Klasyczny pieprz czarny mielony Kamis w torebce 20 g.",
    },
    {
      id: "prod-kamis-kurczak",
      name: "Kamis Kurczak złocisty",
      brand: "KAMIS",
      subtitle: "Przyprawa do kurczaka, 30 g",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 1.69,
      regularPrice: 2.89,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "kamis-kurczak",
      accentColor: "#D97706",
      description: "Mieszanka ziół i przypraw Kamis do pieczonego kurczaka, 30 g.",
    },
    {
      id: "prod-mus-dawtona",
      name: "Mus owocowy Dawtona 100g",
      brand: "DAWTONA",
      subtitle: "Gruszki-jabłka / Mix smaków",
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
      description: "Mus owocowy w tubce 100 g bez dodatku cukru (gruszki-jabłka lub mix smaków).",
    },
    {
      id: "prod-dawtona-maliny",
      name: "Mus Dawtona Maliny-Jabłka",
      brand: "DAWTONA",
      subtitle: "Tubka 100 g",
      category: "przekaski",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 1.69,
      regularPrice: 2.29,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "dawtona-maliny",
      accentColor: "#DB2777",
      description: "Przecier owocowy z malin i jabłek w tubce 100 g bez dodatku cukru.",
    },
    {
      id: "prod-dawtona-truskawki",
      name: "Mus Dawtona Truskawki-Jabłka",
      brand: "DAWTONA",
      subtitle: "Tubka 100 g",
      category: "przekaski",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 1.69,
      regularPrice: 2.29,
      isLeaflet: true,
      isAgeRestricted: false,
      visualKey: "dawtona-truskawki",
      accentColor: "#E11D48",
      description: "Przecier owocowy z truskawek i jabłek w tubce 100 g bez dodatku cukru.",
    },
    {
      id: "prod-kajzerka",
      name: "Bułka kajzerka świeża",
      brand: "PIEKARNIA MOTYLEK",
      subtitle: "Chrupiąca z pieca, 55g",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 0.59,
      regularPrice: 0.59,
      isLeaflet: false,
      isAgeRestricted: false,
      visualKey: "bread-roll",
      accentColor: "#D97706",
      description: "Świeżo wypiekana bułka kajzerka, 55 g.",
    },
    {
      id: "prod-mleko",
      name: "Mleko UHT 3,2% 1l",
      brand: "ŁACIATE",
      subtitle: "Karton 1 litr",
      category: "napoje",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 4.49,
      regularPrice: 4.49,
      isLeaflet: false,
      isAgeRestricted: false,
      visualKey: "milk",
      accentColor: "#2563EB",
      description: "Polskie mleko UHT o zawartości 3,2% tłuszczu.",
    },
    {
      id: "prod-chleb-wiejski",
      name: "Chleb wiejski na zakwasie",
      brand: "PIEKARNIA MOTYLEK",
      subtitle: "Bochenek 500 g",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 5.49,
      regularPrice: 5.49,
      isLeaflet: false,
      isAgeRestricted: false,
      visualKey: "bread-loaf",
      accentColor: "#B45309",
      description: "Chleb pszenno-żytni na naturalnym zakwasie, chrupiąca skórka, 500 g.",
    },
    {
      id: "prod-paluszki-slone",
      name: "Paluszki słone chrupiące",
      brand: "LAJKONIK",
      subtitle: "Paczka 200 g",
      category: "przekaski",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 4.29,
      regularPrice: 4.29,
      isLeaflet: false,
      isAgeRestricted: false,
      visualKey: "paluszki-slone",
      accentColor: "#DC2626",
      description: "Klasyczne, wypiekane paluszki z solą gruboziarnistą w paczce 200 g.",
    },
  ];

  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, name, brand, subtitle, category, unit_type, unit_label, step, min_qty,
      promo_price, regular_price, is_leaflet, is_age_restricted, visual_key, accent_color, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of products) {
    insertProduct.run(
      p.id,
      p.name,
      p.brand,
      p.subtitle,
      p.category,
      p.unitType,
      p.unitLabel,
      p.step,
      p.minQty,
      p.promoPrice,
      p.regularPrice,
      p.isLeaflet ? 1 : 0,
      p.isAgeRestricted ? 1 : 0,
      p.visualKey,
      p.accentColor,
      p.description
    );
  }

  const insertCoupon = db.prepare(`
    INSERT INTO coupons (
      id, title, subtitle, badge, points_cost, rule_type, target_category,
      target_product_id, discount_percent, min_qty, promo_unit_price,
      min_cart_total, amount_off, valid_until, is_active, is_redeemed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of DEFAULT_COUPONS) {
    insertCoupon.run(
      c.id,
      c.title,
      c.subtitle,
      c.badge,
      c.pointsCost,
      c.ruleType,
      c.targetCategory,
      c.targetProductId,
      c.discountPercent,
      c.minQty,
      c.promoUnitPrice,
      c.minCartTotal,
      c.amountOff,
      c.validUntil,
      c.isActive ? 1 : 0,
      c.isRedeemed ? 1 : 0
    );
  }

  db.prepare(`
    INSERT INTO user_profile (id, name, card_number, qr_code_value, points_balance, selected_store_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    "user-default",
    "Wojtek",
    "MOT-8841-2026-9014",
    "MOTYLEK-KARTA:MOT-8841-2026-9014",
    420,
    "store-wielgolas"
  );
}

/**
 * Seeds a single realistic ready-for-pickup order when the orders table is empty
 * so the Start pickup notification has an active order on first load.
 */
function seedDemoReadyOrderIfEmpty(db: DatabaseSync): void {
  const orderCountRow = db.prepare("SELECT COUNT(*) AS count FROM orders").get() as {
    count: number;
  };
  if (orderCountRow.count > 0) {
    return;
  }

  const storeRow = db
    .prepare("SELECT * FROM stores WHERE id = 'store-wielgolas'")
    .get() as Record<string, unknown> | undefined;
  if (!storeRow) return;

  const store = mapStore(storeRow);
  const productRows = db
    .prepare("SELECT * FROM products")
    .all() as Record<string, unknown>[];
  const products = productRows.map(mapProduct);
  const seedCart: CartItemInput[] = [
    { productId: "prod-ser-gouda", quantity: 2 },
    { productId: "prod-kajzerka", quantity: 4 },
    { productId: "prod-dawtona-maliny", quantity: 2 },
  ];
  const pricing = calculateCartPricing(seedCart, products, []);
  if (pricing.lines.length === 0) return;

  const now = new Date().toISOString();
  const orderId = "ord-demo-ready-104";
  const orderNumber = "MOT-4829";
  const pickupPin = "4829";
  const qrPayload = `MOTYLEK-ODBIOR:${orderNumber}:${pickupPin}:${store.id}`;

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(`
      INSERT INTO orders (
        id, order_number, store_id, store_name, store_address, pickup_slot, pickup_pin,
        qr_payload, payment_method, status, subtotal, discount_total, final_total,
        points_earned, points_spent, requires_age_check, age_verified_confirmed,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderId,
      orderNumber,
      store.id,
      store.name,
      `${store.address}, ${store.city}`,
      "Dziś · do 21:00",
      pickupPin,
      qrPayload,
      "BLIK",
      "ready",
      pricing.promoTotal,
      pricing.couponDiscountTotal,
      pricing.finalTotal,
      pricing.pointsEarned,
      pricing.pointsSpent,
      0,
      0,
      now,
      now
    );

    const insertItem = db.prepare(`
      INSERT INTO order_items (
        id, order_id, product_id, product_name, brand, unit_label,
        quantity, unit_price, line_total, is_age_restricted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    pricing.lines.forEach((line, idx) => {
      insertItem.run(
        `oi-demo-ready-${idx + 1}`,
        orderId,
        line.product.id,
        line.product.name,
        line.product.brand,
        line.product.unitLabel,
        line.quantity,
        line.product.promoPrice,
        line.finalSubtotal,
        line.product.isAgeRestricted ? 1 : 0
      );
    });

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function mapStore(r: Record<string, unknown>): Store {
  return {
    id: String(r.id),
    name: String(r.name),
    address: String(r.address),
    city: String(r.city),
    lat: Number(r.lat ?? 52.2286),
    lng: Number(r.lng ?? 21.0119),
    distanceKm: Number(r.distance_km),
    openHours: String(r.open_hours),
    prepMinutes: Number(r.prep_minutes),
    isOpen: Number(r.is_open) === 1,
  };
}

function mapProduct(r: Record<string, unknown>): Product {
  let boxContents: string[] | undefined;
  if (r.box_contents_json) {
    try {
      const parsed = JSON.parse(String(r.box_contents_json));
      if (Array.isArray(parsed)) {
        boxContents = parsed.map(String);
      }
    } catch {
      boxContents = undefined;
    }
  }
  return {
    id: String(r.id),
    name: String(r.name),
    brand: String(r.brand),
    subtitle: String(r.subtitle),
    category: String(r.category) as Product["category"],
    unitType: String(r.unit_type) as Product["unitType"],
    unitLabel: String(r.unit_label),
    step: Number(r.step),
    minQty: Number(r.min_qty),
    promoPrice: Number(r.promo_price),
    regularPrice: Number(r.regular_price),
    isLeaflet: Number(r.is_leaflet) === 1,
    isAgeRestricted: Number(r.is_age_restricted) === 1,
    isSubscriptionBox: Number(r.is_subscription_box ?? 0) === 1,
    boxContents,
    isRescueItem: Number(r.is_rescue_item ?? 0) === 1,
    expiryLabel: r.expiry_label ? String(r.expiry_label) : undefined,
    rescueStock: r.rescue_stock !== null && r.rescue_stock !== undefined ? Number(r.rescue_stock) : undefined,
    visualKey: String(r.visual_key),
    accentColor: String(r.accent_color),
    description: String(r.description),
  };
}

function mapCoupon(r: Record<string, unknown>): Coupon {
  return {
    id: String(r.id),
    title: String(r.title),
    subtitle: String(r.subtitle),
    badge: String(r.badge),
    pointsCost: Number(r.points_cost),
    ruleType: String(r.rule_type) as Coupon["ruleType"],
    targetCategory: r.target_category ? (String(r.target_category) as Coupon["targetCategory"]) : null,
    targetProductId: r.target_product_id ? String(r.target_product_id) : null,
    discountPercent: r.discount_percent !== null ? Number(r.discount_percent) : null,
    minQty: r.min_qty !== null ? Number(r.min_qty) : null,
    promoUnitPrice: r.promo_unit_price !== null ? Number(r.promo_unit_price) : null,
    minCartTotal: r.min_cart_total !== null ? Number(r.min_cart_total) : null,
    amountOff: r.amount_off !== null ? Number(r.amount_off) : null,
    validUntil: String(r.valid_until),
    isActive: Number(r.is_active) === 1,
    isRedeemed: Number(r.is_redeemed) === 1,
  };
}

function syncRegularCatalogProducts(db: DatabaseSync): void {
  const extras: Product[] = [
    {
      id: "prod-chleb-wiejski",
      name: "Chleb wiejski na zakwasie",
      brand: "PIEKARNIA MOTYLEK",
      subtitle: "Bochenek 500 g",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 5.49,
      regularPrice: 5.49,
      isLeaflet: false,
      isAgeRestricted: false,
      visualKey: "bread-loaf",
      accentColor: "#B45309",
      description: "Chleb pszenno-żytni na naturalnym zakwasie, chrupiąca skórka, 500 g.",
    },
    {
      id: "prod-paluszki-slone",
      name: "Paluszki słone chrupiące",
      brand: "LAJKONIK",
      subtitle: "Paczka 200 g",
      category: "przekaski",
      unitType: "szt",
      unitLabel: "zł / szt.",
      step: 1,
      minQty: 1,
      promoPrice: 4.29,
      regularPrice: 4.29,
      isLeaflet: false,
      isAgeRestricted: false,
      visualKey: "paluszki-slone",
      accentColor: "#DC2626",
      description: "Klasyczne, wypiekane paluszki z solą gruboziarnistą w paczce 200 g.",
    },
  ];

  const insertMissing = db.prepare(`
    INSERT OR IGNORE INTO products (
      id, name, brand, subtitle, category, unit_type, unit_label, step, min_qty,
      promo_price, regular_price, is_leaflet, is_age_restricted, visual_key, accent_color, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of extras) {
    insertMissing.run(
      p.id,
      p.name,
      p.brand,
      p.subtitle,
      p.category,
      p.unitType,
      p.unitLabel,
      p.step,
      p.minQty,
      p.promoPrice,
      p.regularPrice,
      0,
      0,
      p.visualKey,
      p.accentColor,
      p.description
    );
  }
}

function syncSubscriptionBoxes(db: DatabaseSync): void {
  const boxes: Product[] = [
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
      boxContents: [
        "Jabłka ligol · 1 kg",
        "Banany dojrzałe · 1 kg",
        "Gruszki konferencja · 0,5 kg",
        "Pomarańcze soczyste · 0,5 kg",
      ],
      visualKey: "box-fruit",
      accentColor: "#16A34A",
      description:
        "Cotygodniowa porcja świeżych, selekcjonowanych owoców sezonowych w wygodnym boxie subskrypcyjnym.",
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
      boxContents: [
        "Pomidory malinowe · 0,8 kg",
        "Ogórki gruntowe · 0,7 kg",
        "Ziemniaki młode · 1 kg",
        "Marchew i papryka mix · 1 kg",
      ],
      visualKey: "box-veggie",
      accentColor: "#15803D",
      description:
        "Zestaw podstawowych warzyw do codziennego gotowania, kompletowany rano z bieżącej dostawy.",
    },
    {
      id: "box-sniadaniowy",
      name: "Box śniadaniowy",
      brand: "MOTYLEK MARKET",
      subtitle: "Zestaw na cały tydzień",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / box",
      step: 1,
      minQty: 1,
      promoPrice: 44.9,
      regularPrice: 44.9,
      isLeaflet: false,
      isAgeRestricted: false,
      isSubscriptionBox: true,
      boxContents: [
        "Chleb wiejski na zakwasie · 2 szt.",
        "Mleko UHT 3,2% · 2 l",
        "Ser Gouda 150 g · 2 szt.",
        "Mus owocowy Dawtona · 2 szt.",
      ],
      visualKey: "box-breakfast",
      accentColor: "#1B3B8C",
      description:
        "Gotowa baza śniadaniowa dla rodziny: świeże pieczywo, nabiał i przekąski owocowe.",
    },
  ];

  const upsertBox = db.prepare(`
    INSERT INTO products (
      id, name, brand, subtitle, category, unit_type, unit_label, step, min_qty,
      promo_price, regular_price, is_leaflet, is_age_restricted, is_subscription_box,
      box_contents_json, visual_key, accent_color, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      is_subscription_box = excluded.is_subscription_box,
      box_contents_json = excluded.box_contents_json,
      visual_key = excluded.visual_key,
      unit_label = excluded.unit_label
  `);

  for (const box of boxes) {
    upsertBox.run(
      box.id,
      box.name,
      box.brand,
      box.subtitle,
      box.category,
      box.unitType,
      box.unitLabel,
      box.step,
      box.minQty,
      box.promoPrice,
      box.regularPrice,
      0,
      0,
      1,
      JSON.stringify(box.boxContents ?? []),
      box.visualKey,
      box.accentColor,
      box.description
    );
  }
}

/**
 * Seeds Too-Good-To-Go style mystery rescue packs while preserving
 * remaining stock counters across restarts.
 */
function syncRescueProducts(db: DatabaseSync): void {
  const rescueItems: Product[] = [
    {
      id: "rescue-paczka-piekarnia",
      name: "Paczka Pieczywo i Wypieki",
      brand: "MOTYLEK RATUJE",
      subtitle: "Niespodzianka z piekarni",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / paczka",
      step: 1,
      minQty: 1,
      promoPrice: 6.99,
      regularPrice: 18.0,
      isLeaflet: false,
      isAgeRestricted: false,
      isRescueItem: true,
      expiryLabel: "Dziś do 21:00",
      rescueStock: 3,
      visualKey: "rescue-bakery",
      accentColor: "#B45309",
      description:
        "Zamknięta torba niespodzianka ze świeżego pieczywa, bułek i drożdżówek z końca dnia. Dokładna zawartość pozostaje tajemnicą aż do odbioru.",
    },
    {
      id: "rescue-paczka-nabial",
      name: "Paczka Nabiał i Wędliny",
      brand: "MOTYLEK RATUJE",
      subtitle: "Niespodzianka z lodówki",
      category: "wedliny-i-sery",
      unitType: "szt",
      unitLabel: "zł / paczka",
      step: 1,
      minQty: 1,
      promoPrice: 12.99,
      regularPrice: 32.0,
      isLeaflet: false,
      isAgeRestricted: false,
      isRescueItem: true,
      expiryLabel: "Dziś do 21:00",
      rescueStock: 2,
      visualKey: "rescue-deli",
      accentColor: "#1B3B8C",
      description:
        "Spakowany zestaw produktów chłodniczych (sery, wędliny, nabiał) z kończącym się terminem ważności. Sklep dobiera zawartość losowo.",
    },
    {
      id: "rescue-paczka-warzywa",
      name: "Paczka Owoce i Warzywa",
      brand: "MOTYLEK RATUJE",
      subtitle: "Niespodzianka z warzywniaka",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / paczka",
      step: 1,
      minQty: 1,
      promoPrice: 9.99,
      regularPrice: 25.0,
      isLeaflet: false,
      isAgeRestricted: false,
      isRescueItem: true,
      expiryLabel: "Dziś do 21:00",
      rescueStock: 4,
      visualKey: "rescue-produce",
      accentColor: "#15803D",
      description:
        "Gotowa torba świeżych owoców i warzyw do zjedzenia w najbliższych dniach — zawartość dobiera sklep z bieżącej dostawy.",
    },
    {
      id: "rescue-paczka-mix",
      name: "Duża Paczka Mix Sklepowy",
      brand: "MOTYLEK RATUJE",
      subtitle: "Mix niespodzianka",
      category: "spizarnia",
      unitType: "szt",
      unitLabel: "zł / paczka",
      step: 1,
      minQty: 1,
      promoPrice: 16.99,
      regularPrice: 42.0,
      isLeaflet: false,
      isAgeRestricted: false,
      isRescueItem: true,
      expiryLabel: "Do jutra",
      rescueStock: 2,
      visualKey: "rescue-mix",
      accentColor: "#E32629",
      description:
        "Większy zestaw mieszany z różnych działów sklepu z bliską datą przydatności. Zawartość jest niespodzianką o gwarantowanej wartości min. 42 zł.",
    },
  ];

  // Remove legacy individual short-expiry items replaced by Too-Good-To-Go mystery bags
  db.prepare(
    `DELETE FROM products
     WHERE is_rescue_item = 1
       AND id NOT IN ('rescue-paczka-piekarnia', 'rescue-paczka-nabial', 'rescue-paczka-warzywa', 'rescue-paczka-mix')`
  ).run();

  const upsertRescue = db.prepare(`
    INSERT INTO products (
      id, name, brand, subtitle, category, unit_type, unit_label, step, min_qty,
      promo_price, regular_price, is_leaflet, is_age_restricted, is_rescue_item,
      expiry_label, rescue_stock, visual_key, accent_color, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      brand = excluded.brand,
      subtitle = excluded.subtitle,
      unit_label = excluded.unit_label,
      promo_price = excluded.promo_price,
      regular_price = excluded.regular_price,
      is_rescue_item = excluded.is_rescue_item,
      expiry_label = excluded.expiry_label,
      visual_key = excluded.visual_key,
      description = excluded.description
  `);

  for (const item of rescueItems) {
    upsertRescue.run(
      item.id,
      item.name,
      item.brand,
      item.subtitle,
      item.category,
      item.unitType,
      item.unitLabel,
      item.step,
      item.minQty,
      item.promoPrice,
      item.regularPrice,
      0,
      0,
      1,
      item.expiryLabel ?? "Dziś",
      item.rescueStock ?? 1,
      item.visualKey,
      item.accentColor,
      item.description
    );
  }
}

const DEFAULT_COUPONS: Coupon[] = [
  {
    id: "coup-wedliny-15",
    title: "-15% na wędliny i sery",
    subtitle: "Nalicza się w koszyku i przy kasie",
    badge: "Rabat 15%",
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
    title: "Mus Dawtona 100 g · 2+1 gratis",
    subtitle: "Przy zakupie 3 szt. trzecia gratis",
    badge: "2+1 gratis",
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
    isActive: false,
    isRedeemed: false,
  },
  {
    id: "coup-warka-4pack",
    title: "Warka Classic 0,5 l · 2,79 zł/szt.",
    subtitle: "Min. 4 puszki · tylko 18+",
    badge: "4-pak 18+",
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
    isActive: false,
    isRedeemed: false,
  },
  {
    id: "coup-ryz-1gr",
    title: "Ryż biały Britta za 1 gr",
    subtitle: "Paczka po dodaniu do koszyka",
    badge: "250 pkt",
    pointsCost: 250,
    ruleType: "reward_one_gr",
    targetCategory: null,
    targetProductId: "prod-ryz-britta",
    discountPercent: null,
    minQty: 1,
    promoUnitPrice: null,
    minCartTotal: null,
    amountOff: null,
    validUntil: "31.12.2026",
    isActive: false,
    isRedeemed: false,
  },
  {
    id: "coup-zakupy-5zl",
    title: "-5 zł na zakupy od 40 zł",
    subtitle: "Dla zamówień od 40 zł",
    badge: "350 pkt",
    pointsCost: 350,
    ruleType: "cart_amount_off",
    targetCategory: null,
    targetProductId: null,
    discountPercent: null,
    minQty: null,
    promoUnitPrice: null,
    minCartTotal: 40,
    amountOff: 5,
    validUntil: "31.12.2026",
    isActive: false,
    isRedeemed: false,
  },
];

/** Synchronizes concise Polish coupon copy into existing seeded database rows. */
function syncCouponCopy(db: DatabaseSync): void {
  const updateCopy = db.prepare(
    "UPDATE coupons SET title = ?, subtitle = ?, badge = ? WHERE id = ?"
  );
  for (const coupon of DEFAULT_COUPONS) {
    updateCopy.run(coupon.title, coupon.subtitle, coupon.badge, coupon.id);
  }
}

function computeNextCycleDate(
  frequency: Exclude<SubscriptionFrequency, "once">,
  fromIso?: string
): string {
  const base = fromIso ? new Date(fromIso) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const days = frequency === "weekly" ? 7 : frequency === "biweekly" ? 14 : 30;
  const next = new Date(safeBase.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

function mapSubscription(r: Record<string, unknown>): CustomerSubscription {
  return {
    id: String(r.id),
    boxProductId: String(r.box_product_id),
    boxName: String(r.box_name),
    visualKey: String(r.visual_key),
    frequency: String(r.frequency) as CustomerSubscription["frequency"],
    preferredWeekday: String(r.preferred_weekday),
    fulfillmentMode: (r.fulfillment_mode ? String(r.fulfillment_mode) : "pickup") as FulfillmentMode,
    storeId: String(r.store_id),
    storeName: String(r.store_name),
    deliveryAddressText: r.delivery_address_text ? String(r.delivery_address_text) : null,
    unitPrice: Number(r.unit_price),
    discountPercent: Number(r.discount_percent),
    nextDeliveryDate: String(r.next_delivery_date),
    status: String(r.status) as SubscriptionStatus,
    lastOrderId: r.last_order_id ? String(r.last_order_id) : null,
    createdAt: String(r.created_at),
  };
}

export function listSubscriptions(dbInstance?: DatabaseSync): CustomerSubscription[] {
  const db = dbInstance ?? getDb();
  const rows = db
    .prepare("SELECT * FROM subscriptions ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map(mapSubscription);
}

export function updateSubscription(
  subscriptionId: string,
  patch: SubscriptionUpdatePatch,
  dbOverride?: DatabaseSync
): CustomerSubscription[] {
  const db = dbOverride ?? getDb();
  const existing = db
    .prepare("SELECT * FROM subscriptions WHERE id = ?")
    .get(subscriptionId) as Record<string, unknown> | undefined;
  if (!existing) {
    throw new Error("Subskrypcja nie została znaleziona.");
  }

  const currentStatus = String(existing.status) as SubscriptionStatus;
  const currentFrequency = String(
    existing.frequency
  ) as CustomerSubscription["frequency"];
  const nextWeekday = validateSubscriptionUpdate(
    currentStatus,
    currentFrequency,
    patch
  );

  db.prepare("UPDATE subscriptions SET preferred_weekday = ? WHERE id = ?").run(
    nextWeekday,
    subscriptionId
  );

  return listSubscriptions(db);
}

function seedDeliveryAddressesIfEmpty(db: DatabaseSync): void {
  const countRow = db.prepare("SELECT COUNT(*) AS count FROM delivery_addresses").get() as {
    count: number;
  };
  if (countRow.count > 0) {
    return;
  }

  const defaults: DeliveryAddress[] = [
    {
      id: "addr-dom-wielgolas",
      label: "Dom",
      street: "ul. Słoneczna 14",
      postalCode: "05-334",
      city: "Wielgolas",
      notes: "Brama od strony parku, domofon 14",
      lat: 52.041,
      lng: 21.727,
      nearestStoreId: "store-wielgolas",
      distanceKm: 0.7,
      isDefault: true,
    },
    {
      id: "addr-praca-grzebowilk",
      label: "Praca",
      street: "ul. Mazowiecka 42",
      postalCode: "05-332",
      city: "Grzebowilk",
      notes: "Wejście od zaplecza, recepcja",
      lat: 52.119,
      lng: 21.548,
      nearestStoreId: "store-grzebowilk",
      distanceKm: 0.6,
      isDefault: false,
    },
  ];

  const insertAddr = db.prepare(`
    INSERT INTO delivery_addresses (
      id, label, street, postal_code, city, notes, lat, lng,
      nearest_store_id, distance_km, is_default
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const addr of defaults) {
    insertAddr.run(
      addr.id,
      addr.label,
      addr.street,
      addr.postalCode,
      addr.city,
      addr.notes,
      addr.lat,
      addr.lng,
      addr.nearestStoreId,
      addr.distanceKm,
      addr.isDefault ? 1 : 0
    );
  }

  db.prepare(`
    UPDATE user_profile
    SET selected_delivery_address_id = COALESCE(selected_delivery_address_id, ?)
    WHERE id = 'user-default'
  `).run("addr-dom-wielgolas");
}

function mapDeliveryAddress(r: Record<string, unknown>): DeliveryAddress {
  return {
    id: String(r.id),
    label: String(r.label),
    street: String(r.street),
    postalCode: String(r.postal_code),
    city: String(r.city),
    notes: String(r.notes ?? ""),
    lat: Number(r.lat),
    lng: Number(r.lng),
    nearestStoreId: String(r.nearest_store_id),
    distanceKm: Number(r.distance_km),
    isDefault: Number(r.is_default) === 1,
  };
}

function mapProfile(r: Record<string, unknown>): UserProfile {
  return {
    id: String(r.id),
    name: String(r.name),
    cardNumber: String(r.card_number),
    qrCodeValue: String(r.qr_code_value),
    pointsBalance: Number(r.points_balance),
    selectedStoreId: String(r.selected_store_id),
    fulfillmentMode: (r.fulfillment_mode ? String(r.fulfillment_mode) : "pickup") as FulfillmentMode,
    selectedDeliveryAddressId: r.selected_delivery_address_id
      ? String(r.selected_delivery_address_id)
      : null,
  };
}

function mapOrderItem(r: Record<string, unknown>): OrderItem {
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    productId: String(r.product_id),
    productName: String(r.product_name),
    brand: String(r.brand),
    unitLabel: String(r.unit_label),
    quantity: Number(r.quantity),
    unitPrice: Number(r.unit_price),
    lineTotal: Number(r.line_total),
    isAgeRestricted: Number(r.is_age_restricted) === 1,
  };
}

function mapOrder(r: Record<string, unknown>, items: OrderItem[]): Order {
  return {
    id: String(r.id),
    orderNumber: String(r.order_number),
    fulfillmentMode: (r.fulfillment_mode ? String(r.fulfillment_mode) : "pickup") as FulfillmentMode,
    storeId: String(r.store_id),
    storeName: String(r.store_name),
    storeAddress: String(r.store_address),
    pickupSlot: String(r.pickup_slot),
    pickupPin: String(r.pickup_pin),
    qrPayload: String(r.qr_payload),
    paymentMethod: String(r.payment_method) as PaymentMethod,
    status: String(r.status) as OrderStatus,
    subtotal: Number(r.subtotal),
    discountTotal: Number(r.discount_total),
    deliveryFee: Number(r.delivery_fee ?? 0),
    finalTotal: Number(r.final_total),
    deliveryAddressText: r.delivery_address_text ? String(r.delivery_address_text) : null,
    deliveryNotes: r.delivery_notes ? String(r.delivery_notes) : null,
    leaveAtDoor: Number(r.leave_at_door ?? 0) === 1,
    courierName: r.courier_name ? String(r.courier_name) : null,
    courierEtaMinutes: r.courier_eta_minutes !== null && r.courier_eta_minutes !== undefined
      ? Number(r.courier_eta_minutes)
      : null,
    courierVehicle: r.courier_vehicle ? String(r.courier_vehicle) : null,
    storeLat: r.store_lat !== null && r.store_lat !== undefined ? Number(r.store_lat) : null,
    storeLng: r.store_lng !== null && r.store_lng !== undefined ? Number(r.store_lng) : null,
    deliveryLat:
      r.delivery_lat !== null && r.delivery_lat !== undefined ? Number(r.delivery_lat) : null,
    deliveryLng:
      r.delivery_lng !== null && r.delivery_lng !== undefined ? Number(r.delivery_lng) : null,
    pointsEarned: Number(r.points_earned),
    pointsSpent: Number(r.points_spent),
    requiresAgeCheck: Number(r.requires_age_check) === 1,
    ageVerifiedConfirmed: Number(r.age_verified_confirmed) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    items,
  };
}

export function listOrders(dbInstance?: DatabaseSync): Order[] {
  const db = dbInstance ?? getDb();
  const orderRows = db
    .prepare("SELECT * FROM orders ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  const itemRows = db.prepare("SELECT * FROM order_items").all() as Record<string, unknown>[];

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const row of itemRows) {
    const item = mapOrderItem(row);
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  return orderRows.map((row) => mapOrder(row, itemsByOrder.get(String(row.id)) ?? []));
}

export function getBootstrapData(): BootstrapPayload {
  const db = getDb();
  const profileRow = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;
  const storeRows = db
    .prepare("SELECT * FROM stores ORDER BY distance_km ASC")
    .all() as Record<string, unknown>[];
  const productRows = db
    .prepare("SELECT * FROM products ORDER BY is_leaflet DESC, name ASC")
    .all() as Record<string, unknown>[];
  const couponRows = db
    .prepare("SELECT * FROM coupons ORDER BY points_cost ASC")
    .all() as Record<string, unknown>[];
  const favRows = db
    .prepare("SELECT product_id FROM favorites")
    .all() as Record<string, unknown>[];
  const addrRows = db
    .prepare("SELECT * FROM delivery_addresses ORDER BY is_default DESC, label ASC")
    .all() as Record<string, unknown>[];

  return {
    profile: mapProfile(profileRow),
    stores: storeRows.map(mapStore),
    deliveryAddresses: addrRows.map(mapDeliveryAddress),
    products: productRows.map(mapProduct),
    coupons: couponRows.map(mapCoupon),
    orders: listOrders(db),
    subscriptions: listSubscriptions(db),
    favoriteProductIds: favRows.map((r) => String(r.product_id)),
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function estimateAddressCoordinates(
  city: string,
  street: string,
  stores: Store[]
): { lat: number; lng: number } {
  const normCity = city.trim().toLowerCase();
  const matchedStore = stores.find(
    (s) =>
      s.city.toLowerCase().includes(normCity) ||
      s.name.toLowerCase().includes(normCity)
  );
  const baseStore = matchedStore ?? stores[0];
  let hash = 0;
  for (let i = 0; i < street.length; i++) {
    hash = (hash * 31 + street.charCodeAt(i)) % 97;
  }
  const latOffset = ((hash % 9) - 4) * 0.0022;
  const lngOffset = (((hash >> 3) % 9) - 4) * 0.0028;
  return {
    lat: Number((baseStore.lat + latOffset).toFixed(5)),
    lng: Number((baseStore.lng + lngOffset).toFixed(5)),
  };
}

export function updateFulfillmentSettings(input: {
  fulfillmentMode: FulfillmentMode;
  selectedDeliveryAddressId?: string | null;
}): UserProfile {
  const db = getDb();
  if (input.fulfillmentMode !== "pickup" && input.fulfillmentMode !== "delivery") {
    throw new Error("Nieprawidłowy tryb realizacji.");
  }

  let nextAddressId = input.selectedDeliveryAddressId ?? null;
  if (nextAddressId) {
    const addr = db
      .prepare("SELECT * FROM delivery_addresses WHERE id = ?")
      .get(nextAddressId) as Record<string, unknown> | undefined;
    if (!addr) {
      throw new Error("Wybrany adres dostawy nie istnieje.");
    }
    db.prepare(
      "UPDATE user_profile SET fulfillment_mode = ?, selected_delivery_address_id = ?, selected_store_id = ? WHERE id = 'user-default'"
    ).run(input.fulfillmentMode, nextAddressId, String(addr.nearest_store_id));
  } else {
    db.prepare("UPDATE user_profile SET fulfillment_mode = ? WHERE id = 'user-default'").run(
      input.fulfillmentMode
    );
  }

  const row = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;
  return mapProfile(row);
}

export function createDeliveryAddress(input: {
  label: string;
  street: string;
  postalCode: string;
  city: string;
  notes?: string;
}): {
  addresses: DeliveryAddress[];
  profile: UserProfile;
} {
  const db = getDb();
  const street = input.street.trim();
  const postalCode = input.postalCode.trim();
  const city = input.city.trim();
  const label = input.label.trim() || "Inny adres";
  const notes = (input.notes ?? "").trim();

  if (!street || !city) {
    throw new Error("Podaj ulicę z numerem oraz miejscowość dostawy.");
  }

  const storeRows = db.prepare("SELECT * FROM stores").all() as Record<string, unknown>[];
  const stores = storeRows.map(mapStore);
  const coords = estimateAddressCoordinates(city, street, stores);

  let nearest = stores[0];
  let bestDist = haversineKm(coords.lat, coords.lng, stores[0].lat, stores[0].lng);
  for (const store of stores.slice(1)) {
    const d = haversineKm(coords.lat, coords.lng, store.lat, store.lng);
    if (d < bestDist) {
      bestDist = d;
      nearest = store;
    }
  }
  const distanceKm = Math.max(0.4, bestDist);

  const id = `addr-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  db.prepare(`
    INSERT INTO delivery_addresses (
      id, label, street, postal_code, city, notes, lat, lng,
      nearest_store_id, distance_km, is_default
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    id,
    label,
    street,
    postalCode || "05-334",
    city,
    notes,
    coords.lat,
    coords.lng,
    nearest.id,
    distanceKm
  );

  db.prepare(
    "UPDATE user_profile SET fulfillment_mode = 'delivery', selected_delivery_address_id = ?, selected_store_id = ? WHERE id = 'user-default'"
  ).run(id, nearest.id);

  const addrRows = db
    .prepare("SELECT * FROM delivery_addresses ORDER BY is_default DESC, label ASC")
    .all() as Record<string, unknown>[];
  const profileRow = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;

  return {
    addresses: addrRows.map(mapDeliveryAddress),
    profile: mapProfile(profileRow),
  };
}

export function deleteDeliveryAddress(addressId: string): {
  addresses: DeliveryAddress[];
  profile: UserProfile;
} {
  const db = getDb();
  const countRow = db.prepare("SELECT COUNT(*) AS count FROM delivery_addresses").get() as {
    count: number;
  };
  if (countRow.count <= 1) {
    throw new Error("Musisz posiadać co najmniej jeden zapisany adres dostawy.");
  }

  db.prepare("DELETE FROM delivery_addresses WHERE id = ?").run(addressId);

  const remaining = db
    .prepare("SELECT * FROM delivery_addresses ORDER BY is_default DESC, label ASC")
    .all() as Record<string, unknown>[];

  const profileRow = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;

  if (String(profileRow.selected_delivery_address_id ?? "") === addressId && remaining[0]) {
    db.prepare(
      "UPDATE user_profile SET selected_delivery_address_id = ? WHERE id = 'user-default'"
    ).run(String(remaining[0].id));
  }

  const nextProfileRow = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;

  return {
    addresses: remaining.map(mapDeliveryAddress),
    profile: mapProfile(nextProfileRow),
  };
}

export function toggleFavoriteProduct(productId: string): string[] {
  const db = getDb();
  const product = db.prepare("SELECT id FROM products WHERE id = ?").get(productId);
  if (!product) {
    throw new Error("Produkt nie istnieje.");
  }

  const existing = db
    .prepare("SELECT product_id FROM favorites WHERE product_id = ?")
    .get(productId);

  if (existing) {
    db.prepare("DELETE FROM favorites WHERE product_id = ?").run(productId);
  } else {
    db.prepare("INSERT INTO favorites (product_id) VALUES (?)").run(productId);
  }

  const favRows = db
    .prepare("SELECT product_id FROM favorites")
    .all() as Record<string, unknown>[];
  return favRows.map((r) => String(r.product_id));
}

export function updateSelectedStore(storeId: string): UserProfile {
  const db = getDb();
  const store = db.prepare("SELECT id FROM stores WHERE id = ?").get(storeId);
  if (!store) {
    throw new Error("Wybrany sklep nie istnieje.");
  }

  db.prepare("UPDATE user_profile SET selected_store_id = ? WHERE id = 'user-default'").run(
    storeId
  );

  const row = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;
  return mapProfile(row);
}

export function toggleCouponActivation(couponId: string): {
  coupons: Coupon[];
  profile: UserProfile;
} {
  const db = getDb();
  const couponRow = db.prepare("SELECT * FROM coupons WHERE id = ?").get(couponId) as
    | Record<string, unknown>
    | undefined;
  if (!couponRow) {
    throw new Error("Kupon nie został znaleziony.");
  }
  const coupon = mapCoupon(couponRow);
  const profileRow = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;
  const profile = mapProfile(profileRow);

  if (coupon.isRedeemed) {
    throw new Error("Ten kupon został już wykorzystany w zamówieniu.");
  }

  if (coupon.isActive) {
    throw new Error("Raz aktywowanego kuponu nie można dezaktywować.");
  }

  if (coupon.pointsCost > 0) {
    const activeCostRow = db
      .prepare(
        "SELECT COALESCE(SUM(points_cost), 0) AS total_cost FROM coupons WHERE is_active = 1 AND is_redeemed = 0"
      )
      .get() as { total_cost: number };
    const availablePoints = Math.max(0, profile.pointsBalance - activeCostRow.total_cost);
    if (coupon.pointsCost > availablePoints) {
      const reservedNote =
        activeCostRow.total_cost > 0
          ? ` (${activeCostRow.total_cost} pkt zarezerwowane w aktywnych kuponach)`
          : "";
      throw new Error(
        `Za mało dostępnych punktów! Potrzebujesz ${coupon.pointsCost} pkt, dostępne: ${availablePoints} pkt${reservedNote}.`
      );
    }
  }

  db.prepare("UPDATE coupons SET is_active = 1 WHERE id = ?").run(couponId);

  const couponRows = db
    .prepare("SELECT * FROM coupons ORDER BY points_cost ASC")
    .all() as Record<string, unknown>[];
  return {
    coupons: couponRows.map(mapCoupon),
    profile,
  };
}

export interface CreateOrderInput {
  storeId: string;
  fulfillmentMode?: FulfillmentMode;
  deliveryAddressId?: string | null;
  deliveryNotes?: string;
  leaveAtDoor?: boolean;
  pickupSlot: string;
  paymentMethod: PaymentMethod;
  blikCode?: string;
  ageVerifiedConfirmed: boolean;
  items: CartItemInput[];
}

export function createOrder(
  input: CreateOrderInput,
  dbOverride?: DatabaseSync
): {
  order: Order;
  profile: UserProfile;
  coupons: Coupon[];
  subscriptions: CustomerSubscription[];
  products: Product[];
} {
  const db = dbOverride ?? getDb();

  if (!input.items || input.items.length === 0) {
    throw new Error("Koszyk jest pusty.");
  }

  if (input.paymentMethod === "blik") {
    const cleanCode = (input.blikCode ?? "").replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error("Podaj prawidłowy 6-cyfrowy kod BLIK.");
    }
  }

  const fulfillmentMode: FulfillmentMode = input.fulfillmentMode ?? "pickup";

  const productRows = db.prepare("SELECT * FROM products").all() as Record<string, unknown>[];
  const products = productRows.map(mapProduct);
  const couponRows = db.prepare("SELECT * FROM coupons").all() as Record<string, unknown>[];
  const coupons = couponRows.map(mapCoupon);

  const profileRow = db
    .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
    .get() as Record<string, unknown>;
  const profile = mapProfile(profileRow);

  let resolvedAddress: DeliveryAddress | null = null;
  let resolvedStoreId = input.storeId;

  if (fulfillmentMode === "delivery") {
    const addrId = input.deliveryAddressId ?? profile.selectedDeliveryAddressId;
    if (!addrId) {
      throw new Error("Wybierz adres dostawy przed złożeniem zamówienia.");
    }
    const addrRow = db
      .prepare("SELECT * FROM delivery_addresses WHERE id = ?")
      .get(addrId) as Record<string, unknown> | undefined;
    if (!addrRow) {
      throw new Error("Wybrany adres dostawy nie istnieje.");
    }
    resolvedAddress = mapDeliveryAddress(addrRow);
    resolvedStoreId = resolvedAddress.nearestStoreId;
  }

  const storeRow = db.prepare("SELECT * FROM stores WHERE id = ?").get(resolvedStoreId) as
    | Record<string, unknown>
    | undefined;
  if (!storeRow) {
    throw new Error("Wybrany sklep realizujący zamówienie nie istnieje.");
  }
  const store = mapStore(storeRow);

  const pricing = calculateCartPricing(input.items, products, coupons, { fulfillmentMode });
  if (pricing.lines.length === 0) {
    throw new Error("Brak poprawnych produktów w koszyku.");
  }

  if (fulfillmentMode === "delivery" && pricing.itemsFinalTotal < MIN_DELIVERY_ORDER_PLN) {
    throw new Error(
      `Minimalna wartość produktów dla dostawy to ${MIN_DELIVERY_ORDER_PLN.toFixed(2).replace(".", ",")} zł.`
    );
  }

  if (pricing.requiresAgeVerification && !input.ageVerifiedConfirmed) {
    throw new Error(
      "Koszyk zawiera alkohol (18+). Potwierdź pełnoletność przed opłaceniem zamówienia."
    );
  }

  if (pricing.pointsSpent > profile.pointsBalance) {
    throw new Error("Niewystarczająca liczba punktów do użycia wybranych nagród.");
  }

  const leaveAtDoor =
    fulfillmentMode === "delivery" && !pricing.requiresAgeVerification
      ? Boolean(input.leaveAtDoor)
      : false;
  const deliveryAddressText = resolvedAddress
    ? `${resolvedAddress.street}, ${resolvedAddress.postalCode} ${resolvedAddress.city}`
    : null;
  const deliveryNotes =
    fulfillmentMode === "delivery"
      ? (input.deliveryNotes ?? resolvedAddress?.notes ?? "").trim() || null
      : null;
  const courierEtaMinutes =
    fulfillmentMode === "delivery" && resolvedAddress
      ? Math.max(25, store.prepMinutes + Math.round(resolvedAddress.distanceKm * 6))
      : null;

  const now = new Date().toISOString();
  const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const orderNumber = `MOT-${Math.floor(1000 + Math.random() * 9000)}`;
  const pickupPin = String(Math.floor(1000 + Math.random() * 9000));
  const qrPayload = `MOTYLEK-ODBIOR:${orderNumber}:${pickupPin}:${store.id}`;

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(`
      INSERT INTO orders (
        id, order_number, fulfillment_mode, store_id, store_name, store_address,
        pickup_slot, pickup_pin, qr_payload, payment_method, status, subtotal,
        discount_total, delivery_fee, final_total, delivery_address_text,
        delivery_notes, leave_at_door, courier_name, courier_eta_minutes,
        courier_vehicle, store_lat, store_lng, delivery_lat, delivery_lng,
        points_earned, points_spent, requires_age_check, age_verified_confirmed,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderId,
      orderNumber,
      fulfillmentMode,
      store.id,
      store.name,
      `${store.address}, ${store.city}`,
      input.pickupSlot,
      pickupPin,
      qrPayload,
      input.paymentMethod,
      "paid",
      pricing.promoTotal,
      Math.round((pricing.couponDiscountTotal + pricing.subscriptionDiscountTotal) * 100) / 100,
      pricing.deliveryFee,
      pricing.finalTotal,
      deliveryAddressText,
      deliveryNotes,
      leaveAtDoor ? 1 : 0,
      null,
      courierEtaMinutes,
      null,
      store.lat,
      store.lng,
      resolvedAddress?.lat ?? null,
      resolvedAddress?.lng ?? null,
      pricing.pointsEarned,
      pricing.pointsSpent,
      pricing.requiresAgeVerification ? 1 : 0,
      input.ageVerifiedConfirmed ? 1 : 0,
      now,
      now
    );

    const insertItem = db.prepare(`
      INSERT INTO order_items (
        id, order_id, product_id, product_name, brand, unit_label,
        quantity, unit_price, line_total, is_age_restricted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const line of pricing.lines) {
      if (line.product.isRescueItem) {
        const stockRow = db
          .prepare("SELECT rescue_stock FROM products WHERE id = ?")
          .get(line.product.id) as { rescue_stock: number | null } | undefined;
        const availableStock = Number(stockRow?.rescue_stock ?? 0);
        if (line.quantity > availableStock) {
          throw new Error(
            availableStock <= 0
              ? `Produkt "${line.product.name}" został już wyprzedany.`
              : `Dostępne tylko ${availableStock} szt. produktu "${line.product.name}".`
          );
        }
        db.prepare(
          "UPDATE products SET rescue_stock = MAX(0, COALESCE(rescue_stock, 0) - ?) WHERE id = ?"
        ).run(line.quantity, line.product.id);
      }

      insertItem.run(
        `oi-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        orderId,
        line.product.id,
        line.product.name,
        line.product.brand,
        line.product.unitLabel,
        line.quantity,
        line.product.promoPrice,
        line.finalSubtotal,
        line.product.isAgeRestricted ? 1 : 0
      );

      if (
        line.product.isSubscriptionBox &&
        line.subscriptionFrequency &&
        line.subscriptionFrequency !== "once"
      ) {
        const matchedInput = input.items.find((it) => it.productId === line.product.id);
        const weekday = matchedInput?.preferredWeekday?.trim() || "Piątek";
        const discountPct = getSubscriptionDiscountPercent(line.subscriptionFrequency);
        const perBoxPrice =
          Math.round((line.finalSubtotal / Math.max(1, line.quantity)) * 100) / 100;

        db.prepare(`
          INSERT INTO subscriptions (
            id, box_product_id, box_name, visual_key, frequency, preferred_weekday,
            fulfillment_mode, store_id, store_name, delivery_address_text,
            unit_price, discount_percent, next_delivery_date, status, last_order_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          line.product.id,
          line.product.name,
          line.product.visualKey,
          line.subscriptionFrequency,
          weekday,
          fulfillmentMode,
          store.id,
          store.name,
          deliveryAddressText,
          perBoxPrice,
          discountPct,
          computeNextCycleDate(line.subscriptionFrequency, now),
          "active",
          orderId,
          now
        );
      }
    }

    // Mark points-costing applied coupons as deactivated/redeemed once used
    for (const applied of pricing.appliedCoupons) {
      if (applied.pointsCost > 0) {
        db.prepare("UPDATE coupons SET is_active = 0, is_redeemed = 1 WHERE id = ?").run(
          applied.couponId
        );
      }
    }

    const nextBalance = Math.max(
      0,
      profile.pointsBalance - pricing.pointsSpent + pricing.pointsEarned
    );
    db.prepare(
      "UPDATE user_profile SET points_balance = ?, selected_store_id = ? WHERE id = 'user-default'"
    ).run(nextBalance, store.id);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const orders = listOrders(db);
  const createdOrder = orders.find((o) => o.id === orderId)!;
  const updatedProfile = mapProfile(
    db
      .prepare("SELECT * FROM user_profile WHERE id = 'user-default'")
      .get() as Record<string, unknown>
  );
  const updatedCoupons = (
    db
      .prepare("SELECT * FROM coupons ORDER BY points_cost ASC")
      .all() as Record<string, unknown>[]
  ).map(mapCoupon);

  const updatedProducts = (
    db.prepare("SELECT * FROM products").all() as Record<string, unknown>[]
  ).map(mapProduct);

  return {
    order: createdOrder,
    profile: updatedProfile,
    coupons: updatedCoupons,
    subscriptions: listSubscriptions(db),
    products: updatedProducts,
  };
}

const NEXT_PICKUP_STATUS: Record<OrderStatus, OrderStatus> = {
  paid: "preparing",
  preparing: "ready",
  ready: "picked_up",
  in_delivery: "picked_up",
  picked_up: "picked_up",
  delivered: "delivered",
};

const NEXT_DELIVERY_STATUS: Record<OrderStatus, OrderStatus> = {
  paid: "preparing",
  preparing: "in_delivery",
  ready: "in_delivery",
  in_delivery: "delivered",
  picked_up: "picked_up",
  delivered: "delivered",
};

export function advanceOrderStatus(orderId: string, explicitStatus?: OrderStatus): Order {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    throw new Error("Zamówienie nie zostało znalezione.");
  }

  const mode = (row.fulfillment_mode ? String(row.fulfillment_mode) : "pickup") as FulfillmentMode;
  const currentStatus = String(row.status) as OrderStatus;
  const nextStatus =
    explicitStatus ??
    (mode === "delivery" ? NEXT_DELIVERY_STATUS[currentStatus] : NEXT_PICKUP_STATUS[currentStatus]);
  const now = new Date().toISOString();

  const courierName =
    mode === "delivery" && nextStatus === "in_delivery"
      ? (row.courier_name ? String(row.courier_name) : "Marek Nowak")
      : row.courier_name
        ? String(row.courier_name)
        : null;

  db.prepare(
    "UPDATE orders SET status = ?, courier_name = ?, updated_at = ? WHERE id = ?"
  ).run(nextStatus, courierName, now, orderId);

  const orders = listOrders(db);
  return orders.find((o) => o.id === orderId)!;
}

async function fetchOsrmStreetRoute(
  storeLat: number,
  storeLng: number,
  deliveryLat: number,
  deliveryLng: number
): Promise<TrackingPoint[] | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${storeLng},${storeLat};${deliveryLng},${deliveryLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      routes?: { geometry?: { coordinates?: [number, number][] } }[];
    };
    const coords = data.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    return coords.map(([lng, lat]) => ({ lat, lng }));
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Returns live Uber Eats-style delivery tracking snapshot with real OSRM street
 * route geometry (cached in SQLite) and syncs delivery phase to the database.
 */
export async function getDeliveryTracking(orderId: string): Promise<{
  tracking: DeliveryTrackingSnapshot;
  order: Order;
}> {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    throw new Error("Zamówienie nie zostało znalezione.");
  }

  const storeRow = db
    .prepare("SELECT * FROM stores WHERE id = ?")
    .get(String(row.store_id)) as Record<string, unknown> | undefined;
  const store = storeRow ? mapStore(storeRow) : null;

  const storeLat =
    row.store_lat !== null && row.store_lat !== undefined
      ? Number(row.store_lat)
      : store?.lat ?? 52.036;
  const storeLng =
    row.store_lng !== null && row.store_lng !== undefined
      ? Number(row.store_lng)
      : store?.lng ?? 21.721;

  const addrFallback = db
    .prepare("SELECT lat, lng FROM delivery_addresses WHERE nearest_store_id = ? LIMIT 1")
    .get(String(row.store_id)) as { lat?: number; lng?: number } | undefined;

  const deliveryLat =
    row.delivery_lat !== null && row.delivery_lat !== undefined
      ? Number(row.delivery_lat)
      : Number(addrFallback?.lat ?? storeLat + 0.005);
  const deliveryLng =
    row.delivery_lng !== null && row.delivery_lng !== undefined
      ? Number(row.delivery_lng)
      : Number(addrFallback?.lng ?? storeLng + 0.006);

  let cachedRoutePoints: TrackingPoint[] | null = null;
  if (row.route_points_json) {
    try {
      const parsed = JSON.parse(String(row.route_points_json)) as TrackingPoint[];
      if (Array.isArray(parsed) && parsed.length >= 2) {
        cachedRoutePoints = parsed;
      }
    } catch {
      cachedRoutePoints = null;
    }
  }

  if (!cachedRoutePoints) {
    const osrmPoints = await fetchOsrmStreetRoute(storeLat, storeLng, deliveryLat, deliveryLng);
    if (osrmPoints) {
      cachedRoutePoints = osrmPoints;
      db.prepare("UPDATE orders SET route_points_json = ? WHERE id = ?").run(
        JSON.stringify(osrmPoints),
        orderId
      );
    }
  }

  const currentStatus = String(row.status) as OrderStatus;
  const storeLocality = String(row.store_name).replace(/^Motylek Market\s+(?:\d+\s+)?/i, "").trim();

  const tracking = computeDeliveryTrackingSnapshot({
    orderId,
    currentStatus,
    createdAtIso: String(row.created_at),
    baseEtaMinutes:
      row.courier_eta_minutes !== null && row.courier_eta_minutes !== undefined
        ? Number(row.courier_eta_minutes)
        : 25,
    storeName: storeLocality || "Motylek Market",
    storeLat,
    storeLng,
    deliveryLat,
    deliveryLng,
    routePoints: cachedRoutePoints,
    courierName: row.courier_name ? String(row.courier_name) : null,
    courierVehicle: row.courier_vehicle ? String(row.courier_vehicle) : null,
  });

  if (
    tracking.status !== currentStatus ||
    (tracking.courierName && !row.courier_name)
  ) {
    db.prepare(`
      UPDATE orders
      SET status = ?, courier_name = ?, courier_vehicle = ?, updated_at = ?
      WHERE id = ?
    `).run(
      tracking.status,
      tracking.courierName,
      tracking.courierVehicle,
      new Date().toISOString(),
      orderId
    );
  }

  const orders = listOrders(db);
  const updatedOrder = orders.find((o) => o.id === orderId)!;
  return { tracking, order: updatedOrder };
}
