"use client";

import React from "react";

const PRODUCT_PHOTO_MAP: Record<string, { src: string; alt: string }> = {
  "cheese-edam": { src: "/images/products/cheese-edam.jpg", alt: "Rycki Edam" },
  "cheese-gouda": { src: "/images/products/cheese-gouda.jpg", alt: "Ser Gouda 150g" },
  "turkey-ham": {
    src: "/images/products/turkey-ham.jpg",
    alt: "Bianka pierś gotowana z indyka",
  },
  pate: { src: "/images/products/pate.jpg", alt: "Pasztet biały" },
  sopocka: { src: "/images/products/sopocka.jpg", alt: "Polędwica sopocka" },
  "veggie-ham": {
    src: "/images/products/veggie-ham.jpg",
    alt: "Polędwica z warzywami",
  },
  "warka-beer": {
    src: "/images/products/warka-beer.jpg",
    alt: "Piwo Warka puszka 0,5l",
  },
  "rice-britta": {
    src: "/images/products/rice-britta.jpg",
    alt: "Ryż biały Britta 4x100g",
  },
  "spices-kamis": {
    src: "/images/products/spices-kamis.jpg",
    alt: "Przyprawy Kamis zestaw 2 szt.",
  },
  "kamis-pieprz": {
    src: "/images/products/kamis-pieprz.jpg",
    alt: "Kamis Pieprz czarny mielony",
  },
  "kamis-kurczak": {
    src: "/images/products/kamis-kurczak.jpg",
    alt: "Kamis Przyprawa do kurczaka złocista",
  },
  "dawtona-mousse": {
    src: "/images/products/dawtona-mousse.jpg",
    alt: "Mus owocowy Dawtona 100g",
  },
  "dawtona-maliny": {
    src: "/images/products/dawtona-maliny.jpg",
    alt: "Mus Dawtona Maliny-Jabłka 100g",
  },
  "dawtona-truskawki": {
    src: "/images/products/dawtona-truskawki.jpg",
    alt: "Mus Dawtona Truskawki-Jabłka 100g",
  },
  "bread-roll": {
    src: "/images/products/bread-roll.jpg",
    alt: "Bułka kajzerka świeża",
  },
  "bread-loaf": {
    src: "/images/products/bread-loaf.jpg",
    alt: "Chleb wiejski na zakwasie",
  },
  "paluszki-slone": {
    src: "/images/products/paluszki-slone.jpg",
    alt: "Paluszki słone chrupiące 200g",
  },
  milk: { src: "/images/products/milk.jpg", alt: "Mleko UHT 3,2% 1l" },
  "rescue-bakery": {
    src: "/images/products/rescue-bakery.jpg",
    alt: "Paczka Pieczywo i Wypieki",
  },
  "rescue-deli": {
    src: "/images/products/rescue-deli.jpg",
    alt: "Paczka Nabiał i Wędliny",
  },
  "rescue-produce": {
    src: "/images/products/rescue-produce.jpg",
    alt: "Paczka Owoce i Warzywa",
  },
  "rescue-mix": {
    src: "/images/products/rescue-mix.jpg",
    alt: "Duża Paczka Mix Sklepowy",
  },
};

function CrateIllustration({ variant }: { variant: "fruit" | "veggie" }) {
  return (
    <svg
      viewBox="0 0 160 120"
      className="w-full h-full bg-[#F5F6F8]"
      role="img"
      aria-label={variant === "fruit" ? "Box owocowy" : "Box warzywny"}
    >
      {variant === "fruit" ? (
        <g>
          {/* Apple, banana, orange, pear */}
          <path
            d="M36 58 C44 26, 78 24, 92 48 C84 52, 62 44, 46 64 Z"
            fill="#FACC15"
          />
          <circle cx="108" cy="48" r="19" fill="#F97316" />
          <circle cx="114" cy="42" r="2.5" fill="#FDBA74" />
          <circle cx="52" cy="54" r="18" fill="#DC2626" />
          <path d="M52 36 C54 30, 58 28, 60 30" stroke="#15803D" strokeWidth="3" strokeLinecap="round" fill="none" />
          <ellipse cx="83" cy="54" rx="15" ry="18" fill="#84CC16" />
          <circle cx="72" cy="38" r="5" fill="#7C3AED" />
          <circle cx="80" cy="42" r="5" fill="#6D28D9" />
          <circle cx="75" cy="46" r="5" fill="#7C3AED" />
        </g>
      ) : (
        <g>
          {/* Carrots, tomato, cucumber, pepper */}
          <path d="M36 56 L68 24 L76 32 L44 64 Z" fill="#F97316" />
          <path d="M68 24 C74 18, 82 18, 84 22" stroke="#16A34A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <ellipse cx="104" cy="48" rx="22" ry="11" transform="rotate(-18 104 48)" fill="#16A34A" />
          <circle cx="56" cy="52" r="17" fill="#E11D48" />
          <path d="M52 35 L56 39 L60 35" stroke="#15803D" strokeWidth="3" strokeLinecap="round" fill="none" />
          <rect x="74" y="34" width="26" height="28" rx="9" fill="#EAB308" />
          <path d="M87 34 L87 28" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {/* Kraft Crate */}
      <rect x="26" y="58" width="108" height="44" rx="6" fill="#D6B58B" />
      <rect x="26" y="58" width="108" height="10" rx="3" fill="#E3C7A1" />
      <line x1="26" y1="78" x2="134" y2="78" stroke="#B99466" strokeWidth="2" />
      <line x1="26" y1="90" x2="134" y2="90" stroke="#B99466" strokeWidth="2" />
      <rect x="64" y="71" width="32" height="18" rx="3" fill="#FFFFFF" />
      <rect x="70" y="77" width="20" height="3" rx="1.5" fill="#1B3B8C" />
      <rect x="74" y="82" width="12" height="2.5" rx="1.25" fill="#E32629" />
    </svg>
  );
}

function LeafletIllustration() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-full h-full bg-[#FFF5F5]"
      role="img"
      aria-label="Gazetka promocyjna"
    >
      {/* Back page */}
      <rect
        x="34"
        y="22"
        width="60"
        height="78"
        rx="6"
        transform="rotate(7 64 61)"
        fill="#1B3B8C"
      />
      {/* Front flyer page */}
      <rect x="24" y="20" width="60" height="78" rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
      <rect x="24" y="20" width="60" height="22" rx="6" fill="#E32629" />
      <rect x="24" y="34" width="60" height="8" fill="#E32629" />
      {/* Mini promo blocks */}
      <rect x="32" y="50" width="20" height="18" rx="3" fill="#F1F5F9" />
      <rect x="56" y="50" width="20" height="18" rx="3" fill="#F1F5F9" />
      <rect x="32" y="74" width="44" height="5" rx="2.5" fill="#CBD5E1" />
      <rect x="32" y="83" width="30" height="5" rx="2.5" fill="#E2E8F0" />
      {/* Promo % badge */}
      <circle cx="76" cy="40" r="13" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
      <text
        x="76"
        y="44"
        textAnchor="middle"
        fontSize="12"
        fontWeight="800"
        fill="#1B3B8C"
      >
        %
      </text>
    </svg>
  );
}

const PHOTO_COLLAGE_MAP: Record<string, string[]> = {
  "cat-all": ["bread-loaf", "milk", "paluszki-slone", "cheese-edam"],
  "cat-pantry": ["bread-loaf", "rice-britta", "spices-kamis", "bread-roll"],
  "cat-deli": ["cheese-edam", "sopocka"],
  "cat-snacks": ["paluszki-slone", "dawtona-mousse"],
  "box-breakfast": ["bread-loaf", "milk", "cheese-gouda", "dawtona-mousse"],
};

export function ProductVisual({
  visualKey,
  className = "w-full h-full",
}: {
  visualKey: string;
  className?: string;
}) {
  if (visualKey === "cat-leaflet") {
    return (
      <div className={`overflow-hidden ${className}`}>
        <LeafletIllustration />
      </div>
    );
  }

  if (visualKey === "box-fruit") {
    return (
      <div className={`overflow-hidden ${className}`}>
        <CrateIllustration variant="fruit" />
      </div>
    );
  }

  if (visualKey === "box-veggie") {
    return (
      <div className={`overflow-hidden ${className}`}>
        <CrateIllustration variant="veggie" />
      </div>
    );
  }

  const collageKeys = PHOTO_COLLAGE_MAP[visualKey];
  if (collageKeys) {
    const gridClass =
      collageKeys.length === 2 ? "grid-cols-2 grid-rows-1" : "grid-cols-2 grid-rows-2";
    return (
      <div className={`grid ${gridClass} gap-0.5 bg-slate-100 overflow-hidden ${className}`}>
        {collageKeys.map((key) => {
          const item = PRODUCT_PHOTO_MAP[key] ?? PRODUCT_PHOTO_MAP["bread-roll"];
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={key}
              src={item.src}
              alt={item.alt}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          );
        })}
      </div>
    );
  }

  const photo = PRODUCT_PHOTO_MAP[visualKey] ?? PRODUCT_PHOTO_MAP["bread-roll"];

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.src}
      alt={photo.alt}
      loading="lazy"
      className={`object-cover ${className}`}
    />
  );
}
