import type { Product, ProductCategory } from "./types";

export interface ProductCategoryMeta {
  id: ProductCategory;
  label: string;
  subtitle: string;
  visualKey: string;
}

export const PRODUCT_CATEGORY_META: ProductCategoryMeta[] = [
  {
    id: "spizarnia",
    label: "Spiżarnia",
    subtitle: "Pieczywo, ryż i przyprawy",
    visualKey: "cat-pantry",
  },
  {
    id: "wedliny-i-sery",
    label: "Sery i Wędliny",
    subtitle: "Sery żółte, szynki i pasztety",
    visualKey: "cat-deli",
  },
  {
    id: "przekaski",
    label: "Przekąski",
    subtitle: "Paluszki i musy owocowe",
    visualKey: "cat-snacks",
  },
  {
    id: "napoje",
    label: "Napoje",
    subtitle: "Mleko i napoje codzienne",
    visualKey: "milk",
  },
  {
    id: "alkohol",
    label: "Piwo 18+",
    subtitle: "Oferta dla pełnoletnich",
    visualKey: "warka-beer",
  },
];

export interface CategorySummary extends ProductCategoryMeta {
  totalCount: number;
  regularCount: number;
  leafletCount: number;
}

/**
 * Aggregates catalog item counts (total, regular-price, and leaflet promo) per shop department.
 */
export function buildCategorySummaries(products: Product[]): CategorySummary[] {
  const counts = new Map<
    ProductCategory,
    { totalCount: number; regularCount: number; leafletCount: number }
  >();

  for (const product of products) {
    const prev = counts.get(product.category) ?? {
      totalCount: 0,
      regularCount: 0,
      leafletCount: 0,
    };
    prev.totalCount += 1;
    if (product.isLeaflet) {
      prev.leafletCount += 1;
    } else {
      prev.regularCount += 1;
    }
    counts.set(product.category, prev);
  }

  return PRODUCT_CATEGORY_META.map((meta) => {
    const entry = counts.get(meta.id) ?? {
      totalCount: 0,
      regularCount: 0,
      leafletCount: 0,
    };
    return {
      ...meta,
      ...entry,
    };
  });
}

/**
 * Returns true if a product matches a free-text query across Polish name, brand, or subtitle.
 */
export function matchesProductSearch(product: Product, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return (
    product.name.toLowerCase().includes(normalized) ||
    product.brand.toLowerCase().includes(normalized) ||
    product.subtitle.toLowerCase().includes(normalized)
  );
}
