"use client";

import React from "react";

export function ButterflyIcon({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Left upper royal blue wing */}
      <path
        d="M30 30C22 14 7 10 5 20C3 28 14 35 28 34Z"
        fill="#1B3B8C"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
      {/* Right upper royal blue wing */}
      <path
        d="M34 30C42 14 57 10 59 20C61 28 50 35 36 34Z"
        fill="#1B3B8C"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
      {/* Wing spots */}
      <circle cx="15" cy="21" r="2.6" fill="#FFFFFF" />
      <circle cx="21" cy="25" r="1.8" fill="#F7C631" />
      <circle cx="49" cy="21" r="2.6" fill="#FFFFFF" />
      <circle cx="43" cy="25" r="1.8" fill="#F7C631" />

      {/* Left lower red wing */}
      <path
        d="M29 34C18 35 11 43 15 49C19 54 27 49 30 39Z"
        fill="#E32629"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
      {/* Right lower red wing */}
      <path
        d="M35 34C46 35 53 43 49 49C45 54 37 49 34 39Z"
        fill="#E32629"
        stroke="#FFFFFF"
        strokeWidth="2"
      />

      {/* Antennae */}
      <path d="M29 20C27 14 23 11 20 12" stroke="#F7C631" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M35 20C37 14 41 11 44 12" stroke="#F7C631" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="20" cy="12" r="2" fill="#E32629" />
      <circle cx="44" cy="12" r="2" fill="#E32629" />

      {/* Sunny yellow body & smiling head */}
      <ellipse cx="32" cy="37" rx="4.5" ry="11" fill="#F7C631" stroke="#B45309" strokeWidth="1.2" />
      <path d="M28.2 35H35.8M28.5 40H35.5" stroke="#E32629" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="23" r="6" fill="#F7C631" stroke="#B45309" strokeWidth="1.2" />
      <circle cx="29.8" cy="22" r="1.1" fill="#1B3B8C" />
      <circle cx="34.2" cy="22" r="1.1" fill="#1B3B8C" />
      <path
        d="M29.8 25C31 26.5 33 26.5 34.2 25"
        stroke="#E32629"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MotylekLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-1.5 select-none">
      <ButterflyIcon className={compact ? "w-8 h-8" : "w-10 h-10"} />
      <div className="flex flex-col leading-none">
        <span
          className={`${
            compact ? "text-lg" : "text-xl"
          } font-black tracking-tight text-[#E32629] drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]`}
        >
          Motylek
        </span>
        <span className="text-[10px] font-black tracking-[0.22em] text-[#1B3B8C] -mt-0.5">
          MARKET
        </span>
      </div>
    </div>
  );
}
