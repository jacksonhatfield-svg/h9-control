import { type PointerEvent, type ReactNode, type Ref, useRef } from "react";
import { cn } from "../smoothui/cn";
import { PARTS, REACH } from "../data/sample";
import { useStore } from "../data/store";

const clamp = (value: number) => Math.min(REACH, Math.max(-REACH, Math.round(value)));

export const spell = (value: number) =>
  value === 0 ? "0 dB" : `${value > 0 ? "+" : "−"}${Math.abs(Math.round(value * 10) / 10)} dB`;

/**
 * One part of the music, as something to pick up. A slider to the keyboard and to
 * assistive technology; both looks on the Sound screen use it.
 */
export function PartHandle({
  children,
  className,
  onActive,
  orientation,
  part,
  ref,
  toValue,
}: {
  children: ReactNode;
  className?: string;
  onActive: (part: number | null) => void;
  orientation: "horizontal" | "vertical";
  part: number;
  ref?: Ref<HTMLDivElement>;
  /** Decibels for a drag of this many pixels from where it began. */
  toValue: (from: number, dx: number, dy: number) => number;
}) {
  const { setPart, sound } = useStore();
  const value = sound[part] ?? 0;
  const drag = useRef<{ from: number; x: number; y: number } | null>(null);
  const end = () => {
    drag.current = null;
  };
  return (
    <div
      aria-label={PARTS[part]}
      aria-orientation={orientation}
      aria-valuemax={REACH}
      aria-valuemin={-REACH}
      aria-valuenow={value}
      aria-valuetext={spell(value)}
      className={cn("absolute touch-none cursor-grab select-none outline-none active:cursor-grabbing", className)}
      data-slot="part"
      onBlur={() => onActive(null)}
      onDoubleClick={() => setPart(part, 0)}
      onFocus={() => onActive(part)}
      onKeyDown={(event) => {
        const by = { ArrowDown: -1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -3, PageUp: 3 }[event.key];
        const next = by ? value + by : { Delete: 0, End: REACH, Home: -REACH }[event.key];
        if (next !== undefined) {
          event.preventDefault();
          setPart(part, clamp(next));
        }
      }}
      onLostPointerCapture={end}
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { from: value, x: event.clientX, y: event.clientY };
      }}
      onPointerEnter={() => onActive(part)}
      onPointerLeave={(event) => {
        if (document.activeElement !== event.currentTarget) {
          onActive(null);
        }
      }}
      onPointerMove={(event) => {
        if (drag.current) {
          const { from, x, y } = drag.current;
          setPart(part, clamp(toValue(from, event.clientX - x, event.clientY - y)));
        }
      }}
      ref={ref}
      role="slider"
      tabIndex={0}
    >
      {children}
    </div>
  );
}
