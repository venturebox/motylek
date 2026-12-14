"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Heart, Tag } from "lucide-react";
import {
  buildCategorySummaries,
  matchesProductSearch,
  PRODUCT_CATEGORY_META,
} from "@/lib/categories";
import { Product, ProductCategory } from "@/lib/types";
import { ProductCard } from "./ProductCard";
import { ProductVisual } from "./ProductVisual";

export type DirectoryCategorySelection = ProductCategory | "favorites";
type OfferScopeFilter = "all" | "regular" | "leaflet";

interface CategoriesViewProps {
  products: Product[];
  favoriteSet: Set<string>;
  qtyByProduct: Map<string, number>;
  searchQuery: string;
  selectedCategory: DirectoryCategorySelection | null;
  onSelectCategory: (category: DirectoryCategorySelection | null) => void;
  onOpenLeaflet: () => void;
  onBackToHome: () => void;
  onToggleFavorite: (productId: string) => void;
  onOpenDetail: (product: Product) => void;
  onAddProduct: (product: Product) => void;
  onChangeQty: (product: Product, delta: number) => void;
}

/**
 * Two-level department directory opened from the Start "Więcej" CTA:
 * Level 1 shows shortcuts (Gazetka, Ulubione) and all shop departments;
 * Level 2 displays all products within the selected department with optional offer scope filter.
 */
export function CategoriesView({
  products,
  favoriteSet,
  qtyByProduct,
  searchQuery,
  selectedCategory,
  onSelectCategory,
  onOpenLeaflet,
  onBackToHome,
  onToggleFavorite,
  onOpenDetail,
  onAddProduct,
  onChangeQty,
}: CategoriesViewProps) {
  const [scopeFilter, setScopeFilter] = useState<OfferScopeFilter>("all");

  useEffect(() => {
    setScopeFilter("all");
  }, [selectedCategory]);

  const categorySummaries = useMemo(() => buildCategorySummaries(products), [products]);
  const leafletCount = useMemo(
    () => products.filter((p) => p.isLeaflet).length,
    [products]
  );
  const favoriteCount = useMemo(
    () => products.filter((p) => favoriteSet.has(p.id)).length,
    [products, favoriteSet]
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const visibleDepartments = useMemo(() => {
    if (!normalizedSearch) return categorySummaries;
    return categorySummaries.filter((cat) => {
      if (
        cat.label.toLowerCase().includes(normalizedSearch) ||
        cat.subtitle.toLowerCase().includes(normalizedSearch)
      ) {
        return true;
      }
      return products.some(
        (p) => p.category === cat.id && matchesProductSearch(p, normalizedSearch)
      );
    });
  }, [categorySummaries, normalizedSearch, products]);

  const searchMatchingProducts = useMemo(() => {
    if (!normalizedSearch) return [];
    return products.filter((p) => matchesProductSearch(p, normalizedSearch));
  }, [normalizedSearch, products]);

  const selectedSummary = useMemo(() => {
    if (!selectedCategory || selectedCategory === "favorites") return null;
    return categorySummaries.find((c) => c.id === selectedCategory) ?? null;
  }, [categorySummaries, selectedCategory]);

  const categoryProducts = useMemo(() => {
    if (!selectedCategory) return [];
    return products.filter((p) => {
      if (selectedCategory === "favorites") {
        if (!favoriteSet.has(p.id)) return false;
      } else if (p.category !== selectedCategory) {
        return false;
      }
      return matchesProductSearch(p, normalizedSearch);
    });
  }, [selectedCategory, products, favoriteSet, normalizedSearch]);

  const hasBothOfferScopes =
    selectedSummary !== null &&
    selectedSummary.regularCount > 0 &&
    selectedSummary.leafletCount > 0;

  const displayedCategoryProducts = useMemo(() => {
    if (!hasBothOfferScopes || scopeFilter === "all") return categoryProducts;
    return categoryProducts.filter((p) =>
      scopeFilter === "regular" ? !p.isLeaflet : p.isLeaflet
    );
  }, [categoryProducts, hasBothOfferScopes, scopeFilter]);

  const activeCategoryTitle =
    selectedCategory === "favorites"
      ? "Ulubione"
      : PRODUCT_CATEGORY_META.find((c) => c.id === selectedCategory)?.label ?? "Kategoria";

  if (selectedCategory !== null) {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              aria-label="Wróć do listy kategorii"
              className="w-8 h-8 rounded-full bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 leading-none">
                Kategorie
              </p>
              <h2 className="text-base font-bold text-slate-900 truncate mt-0.5">
                {activeCategoryTitle}
              </h2>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-400 shrink-0 tabular-nums">
            {displayedCategoryProducts.length} poz.
          </span>
        </div>

        {hasBothOfferScopes && selectedSummary && (
          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            {(
              [
                { id: "all", label: `Wszystkie (${selectedSummary.totalCount})` },
                { id: "regular", label: `Stała oferta (${selectedSummary.regularCount})` },
                { id: "leaflet", label: `W gazetce (${selectedSummary.leafletCount})` },
              ] as const
            ).map((pill) => {
              const active = scopeFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setScopeFilter(pill.id)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer tabular-nums ${
                    active
                      ? "bg-[#1B3B8C] text-white"
                      : "bg-white border border-slate-200/80 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        )}

        {displayedCategoryProducts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200/80 p-8 text-center text-xs text-slate-500 space-y-3">
            <p>
              {selectedCategory === "favorites"
                ? "Nie masz jeszcze zapisanych ulubionych produktów. Dotknij ikony serca na dowolnym produkcie."
                : "Brak produktów w tej kategorii spełniających kryteria wyszukiwania."}
            </p>
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="px-4 py-2 rounded-full bg-[#1B3B8C] text-white text-xs font-semibold cursor-pointer"
            >
              Wróć do kategorii
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {displayedCategoryProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                quantity={qtyByProduct.get(product.id) ?? 0}
                isFavorite={favoriteSet.has(product.id)}
                onToggleFavorite={onToggleFavorite}
                onOpenDetail={onOpenDetail}
                onAdd={onAddProduct}
                onChangeQty={onChangeQty}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToHome}
            aria-label="Wróć na Start"
            className="w-8 h-8 rounded-full bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-bold text-slate-900">Kategorie</h2>
        </div>
        <span className="text-xs font-medium text-slate-400 tabular-nums">
          {visibleDepartments.length} działów
        </span>
      </div>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenLeaflet}
          className="rounded-2xl bg-white border border-slate-200/80 hover:border-[#E32629]/40 p-3 text-left transition-colors cursor-pointer flex items-center gap-2.5"
        >
          <div className="w-9 h-9 rounded-xl bg-[#FFF5F5] text-[#E32629] flex items-center justify-center shrink-0">
            <Tag className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">Gazetka</p>
            <p className="text-[11px] font-medium text-[#E32629] tabular-nums">
              {leafletCount} poz.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectCategory("favorites")}
          className="rounded-2xl bg-white border border-slate-200/80 hover:border-[#E32629]/40 p-3 text-left transition-colors cursor-pointer flex items-center gap-2.5"
        >
          <div className="w-9 h-9 rounded-xl bg-[#FFF5F5] text-[#E32629] flex items-center justify-center shrink-0">
            <Heart
              className={`w-4 h-4 ${
                favoriteCount > 0 ? "fill-[#E32629] text-[#E32629]" : "text-[#E32629]"
              }`}
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">Ulubione</p>
            <p className="text-[11px] font-medium text-slate-500 tabular-nums">
              {favoriteCount} poz.
            </p>
          </div>
        </button>
      </div>

      {/* All Departments Grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Wszystkie działy</h3>
          <span className="text-xs font-medium text-slate-400 tabular-nums">
            {products.length} produktów
          </span>
        </div>

        {visibleDepartments.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200/80 p-6 text-center text-xs text-slate-500">
            Brak działów pasujących do wyszukiwania.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {visibleDepartments.map((cat) => {
              const leafletOnly = cat.regularCount === 0 && cat.leafletCount > 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="rounded-2xl bg-white border border-slate-200/80 hover:border-[#1B3B8C]/40 p-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="relative w-full aspect-[16/10] rounded-xl bg-[#F5F6F8] overflow-hidden">
                      <ProductVisual
                        visualKey={cat.visualKey}
                        className="w-full h-full"
                      />
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                        {leafletOnly && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E32629] text-white text-[9px] font-bold leading-none">
                            Gazetka
                          </span>
                        )}
                        {cat.id === "alkohol" && (
                          <span className="px-1.5 py-0.5 rounded bg-white/95 border border-slate-300 text-[9px] font-bold text-slate-900 leading-none">
                            18+
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 leading-snug mt-2">
                      {cat.label}
                    </h4>
                    <p className="text-[11px] text-slate-500 leading-tight mt-0.5 line-clamp-2">
                      {cat.subtitle}
                    </p>
                  </div>

                  <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#1B3B8C] tabular-nums">
                      {cat.totalCount} poz.
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Search Product Matches inside Categories */}
      {normalizedSearch.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Pasujące produkty</h3>
            <span className="text-xs font-medium text-slate-400 tabular-nums">
              {searchMatchingProducts.length} poz.
            </span>
          </div>
          {searchMatchingProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200/80 p-6 text-center text-xs text-slate-500">
              Brak produktów pasujących do frazy „{searchQuery.trim()}”.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {searchMatchingProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantity={qtyByProduct.get(product.id) ?? 0}
                  isFavorite={favoriteSet.has(product.id)}
                  onToggleFavorite={onToggleFavorite}
                  onOpenDetail={onOpenDetail}
                  onAdd={onAddProduct}
                  onChangeQty={onChangeQty}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
