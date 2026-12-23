"use client";

import { cn } from "../cn";
import { useReducedMotion } from "motion/react";
import { Fragment, type ReactElement, useEffect, useRef } from "react";

export interface GlowHoverItem {
  element: ReactElement;
  id: string;
}

export interface GlowHoverProps {
  className?: string;
  glowIntensity?: number;
  items: GlowHoverItem[];
  maskSize?: number;
}

// Legacy types for backward compatibility
export type GlowHoverCardItem = GlowHoverItem;
export type GlowHoverCardsProps = GlowHoverProps;

export default function GlowHover({
  items,
  className = "",
  maskSize = 400,
  glowIntensity = 0.15,
}: GlowHoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    const overlay = overlayRef.current;
    if (!(container && overlay) || shouldReduceMotion) {
      return;
    }

    const hover = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame: number | null = null;
    let pointer: { x: number; y: number } | null = null;
    const fade = () => {
      pointer = null;
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
      overlay.style.opacity = "0";
    };
    const paint = () => {
      frame = null;
      if (!pointer) {
        return;
      }
      const area = overlay.getBoundingClientRect();
      overlay.style.setProperty("--glow-x", `${pointer.x - area.left}px`);
      overlay.style.setProperty("--glow-y", `${pointer.y - area.top}px`);
      overlay.style.opacity = "1";
    };
    const move = (event: PointerEvent) => {
      if (!hover.matches || event.pointerType === "touch") {
        return;
      }
      pointer = { x: event.clientX, y: event.clientY };
      frame ??= requestAnimationFrame(paint);
    };

    container.addEventListener("pointermove", move);
    container.addEventListener("pointerleave", fade);
    container.addEventListener("pointercancel", fade);
    hover.addEventListener("change", fade);
    return () => {
      fade();
      container.removeEventListener("pointermove", move);
      container.removeEventListener("pointerleave", fade);
      container.removeEventListener("pointercancel", fade);
      hover.removeEventListener("change", fade);
    };
  }, [shouldReduceMotion]);

  // H9: one light and one edge for the whole plate, and none on the lines between
  // cells. It follows the plate's own box, so there is nothing to measure.
  return (
    <div className={cn("relative", className)} ref={containerRef}>
      {items.map(({ id, element }) => (
        <Fragment key={id}>{element}</Fragment>
      ))}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 select-none rounded-[inherit] opacity-0 transition-opacity motion-reduce:hidden"
        ref={overlayRef}
        style={{
          background: `color-mix(in oklch, var(--color-glow) ${glowIntensity * 100}%, transparent)`,
          boxShadow: "inset 0 0 0 0.5px color-mix(in oklch, var(--color-glow) 45%, transparent)",
          maskImage: `radial-gradient(circle ${Math.max(maskSize / 2, 1)}px at var(--glow-x, 0px) var(--glow-y, 0px), black, transparent)`,
        }}
      />
    </div>
  );
}

// Legacy export for backward compatibility
export function GlowHoverCards(props: GlowHoverCardsProps) {
  return <GlowHover {...props} />;
}
