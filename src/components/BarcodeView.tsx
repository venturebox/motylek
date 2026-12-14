"use client";

import React, { useMemo } from "react";

interface BarcodeViewProps {
  value: string;
  className?: string;
}

/**
 * Renders a deterministic crisp 1D store-scanner barcode SVG from a card identifier.
 */
export function BarcodeView({ value, className = "" }: BarcodeViewProps) {
  const bars = useMemo(() => {
    const result: { x: number; width: number }[] = [];
    let cursor = 6;
    // Start guard bars
    result.push({ x: cursor, width: 2 });
    cursor += 4;
    result.push({ x: cursor, width: 2 });
    cursor += 5;

    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      const pattern = [
        ((code >> 0) & 3) + 1,
        ((code >> 2) & 1) + 1,
        ((code >> 3) & 3) + 1,
        ((code >> 5) & 1) + 1,
      ];
      for (let j = 0; j < pattern.length; j++) {
        const w = pattern[j];
        if (j % 2 === 0) {
          result.push({ x: cursor, width: w });
        }
        cursor += w + 1;
      }
    }

    // End guard bars
    result.push({ x: cursor, width: 2 });
    cursor += 4;
    result.push({ x: cursor, width: 2 });
    cursor += 6;

    return { bars: result, totalWidth: cursor };
  }, [value]);

  return (
    <div className={`w-full rounded-2xl bg-white border border-slate-200 px-4 py-2.5 ${className}`}>
      <svg
        viewBox={`0 0 ${bars.totalWidth} 44`}
        className="w-full h-11"
        preserveAspectRatio="none"
        aria-label={`Kod kreskowy: ${value}`}
      >
        {bars.bars.map((bar, idx) => (
          <rect key={idx} x={bar.x} y={2} width={bar.width} height={40} fill="#111827" />
        ))}
      </svg>
      <p className="text-center font-mono text-[11px] font-extrabold tracking-[0.25em] text-slate-700 mt-1">
        {value}
      </p>
    </div>
  );
}
