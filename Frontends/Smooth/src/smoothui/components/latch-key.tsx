"use client";
import { cn } from "../cn";
import { motion, useReducedMotion } from "motion/react";
import { type ComponentPropsWithRef, useState } from "react";
import { DURATION, DURATION_INSTANT, EASE_IN_OUT } from "../lib/animation";

export type LatchKeyProps = Omit<
  ComponentPropsWithRef<"button">,
  "aria-pressed"
> & {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** H9: classes for the key cap, so its material can be set per use. */
  capClassName?: string;
  /** H9: classes for the status light. */
  lightClassName?: string;
  /** H9: how far the released key stands proud. */
  lift?: { rotateX: number; y: number };
};
export default function LatchKey({
  className,
  pressed,
  defaultPressed = false,
  onPressedChange,
  capClassName,
  lightClassName,
  lift = { rotateX: 8, y: -8 },
  onClick,
  type = "button",
  children,
  ...props
}: LatchKeyProps) {
  const reduced = useReducedMotion();
  const [local, setLocal] = useState(defaultPressed);
  const active = pressed ?? local;
  const transition = reduced
    ? DURATION_INSTANT
    : { duration: DURATION.default, ease: EASE_IN_OUT };
  return (
    <button
      {...props}
      type={type}
      aria-pressed={active}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) {
          return;
        }
        setLocal(!active);
        onPressedChange?.(!active);
      }}
      className={cn(
        "focus-ring perspective-midrange relative isolate shrink-0 cursor-pointer select-none outline-none disabled:cursor-not-allowed disabled:opacity-50",
        "size-36 rounded-3xl bg-smooth-900 p-2 shadow-xl dark:bg-smooth-100",
        className,
      )}
    >
      <motion.span
        animate={{ rotateX: active ? 0 : lift.rotateX, y: active ? 1 : lift.y }}
        data-latched={active}
        transition={transition}
        className={cn(
          "relative grid size-full place-items-center rounded-2xl border border-foreground/10 bg-linear-to-b from-card to-primary text-foreground shadow-lg",
          capClassName,
        )}
      >
        <span
          className={cn(
            "absolute top-5 h-1.5 w-9 rounded-full",
            active
              ? "bg-success shadow-[0_0_14px_var(--color-success)]"
              : "bg-foreground/20",
            lightClassName,
          )}
        />
        {children}
      </motion.span>
    </button>
  );
}
