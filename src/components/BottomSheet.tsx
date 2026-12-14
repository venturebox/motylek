"use client";

import React, { useEffect, useRef, useState } from "react";

export type BottomSheetDragProps = Pick<
  React.HTMLAttributes<HTMLDivElement>,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel"
>;

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel: string;
  panelClassName?: string;
  zIndexClass?: string;
  children: React.ReactNode | ((dragProps: BottomSheetDragProps) => React.ReactNode);
}

const SLIDE_DURATION_MS = 320;
const DISMISS_DRAG_THRESHOLD = 88;

/**
 * Shared mobile bottom-sheet container with smooth slide-up/slide-down transitions,
 * backdrop fade, Escape key dismissal, and pointer drag-to-dismiss support.
 */
export function BottomSheet({
  isOpen,
  onClose,
  ariaLabel,
  panelClassName = "rounded-t-2xl bg-[#F5F6F8] max-h-[96%] border-t border-slate-200",
  zIndexClass = "z-50",
  children,
}: BottomSheetProps) {
  const [rendered, setRendered] = useState(isOpen);
  const [openVisual, setOpenVisual] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartYRef = useRef<number | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isOpen) {
      setRendered(true);
      setDragY(0);
      setIsDragging(false);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setOpenVisual(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setOpenVisual(false);
    setDragY(0);
    setIsDragging(false);
    closeTimerRef.current = setTimeout(() => {
      setRendered(false);
    }, SLIDE_DURATION_MS);

    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!rendered) return null;

  const dragProps: BottomSheetDragProps = {
    onPointerDown: (e) => {
      if ((e.target as HTMLElement).closest("button, input, textarea, select, a")) return;
      dragStartYRef.current = e.clientY;
      setIsDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      if (dragStartYRef.current === null) return;
      const delta = Math.max(0, e.clientY - dragStartYRef.current);
      setDragY(delta);
    },
    onPointerUp: () => {
      if (dragStartYRef.current === null) return;
      dragStartYRef.current = null;
      setIsDragging(false);
      if (dragY > DISMISS_DRAG_THRESHOLD) {
        onClose();
      } else {
        setDragY(0);
      }
    },
    onPointerCancel: () => {
      if (dragStartYRef.current === null) return;
      dragStartYRef.current = null;
      setIsDragging(false);
      setDragY(0);
    },
  };

  const backdropOpacity = openVisual ? Math.max(0, 1 - dragY / 360) : 0;

  return (
    <div
      className={`absolute inset-0 ${zIndexClass} flex items-end justify-center ${
        openVisual ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      <div
        onClick={onClose}
        style={{ opacity: backdropOpacity }}
        className="absolute inset-0 bg-slate-950/45 transition-opacity duration-300 ease-out"
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        style={{
          transform: openVisual ? `translateY(${dragY}px)` : "translateY(100%)",
          transition: isDragging
            ? "none"
            : `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.32, 0.72, 0, 1)`,
        }}
        className={`relative w-full overflow-hidden flex flex-col ${panelClassName}`}
      >
        {typeof children === "function" ? children(dragProps) : children}
      </div>
    </div>
  );
}
