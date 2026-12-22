"use client";
import { cn } from "../cn";
import type { ComponentPropsWithRef } from "react";
export type PearlPressProps = ComponentPropsWithRef<"button">;
export default function PearlPress({
  className,
  children,
  ...props
}: PearlPressProps) {
  return (
    <button
      {...props}
      type={props.type ?? "button"}
      className={cn(
        "group focus-ring relative rounded-full p-px outline-none disabled:opacity-50",
        className,
      )}
    >
      <span className="relative isolate flex min-h-14 items-center justify-center overflow-hidden rounded-full bg-card px-8 text-base text-foreground shadow-pearl motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-active:group-enabled:scale-x-[1.02] motion-safe:group-active:group-enabled:scale-y-95">
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[conic-gradient(from_var(--sheen),var(--pearl-a),var(--pearl-b),var(--pearl-c),var(--pearl-b),var(--pearl-a))] transition-[--sheen] duration-300 ease-out motion-safe:group-focus-visible:[--sheen:240deg] motion-safe:group-hover:[--sheen:240deg] motion-reduce:transition-none"
        />
        <span
          aria-hidden="true"
          className="absolute inset-[1.5px] -z-10 rounded-full bg-radial-[ellipse_60%_120%_at_50%_50%] from-pearl via-pearl to-pearl/70"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-6 top-0 -z-10 h-px bg-linear-to-r from-transparent via-on-pearl to-transparent"
        />
        {children}
      </span>
    </button>
  );
}
