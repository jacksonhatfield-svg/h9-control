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
        "group focus-ring relative rounded-full outline-none disabled:opacity-50",
        className,
      )}
    >
      <span className="relative isolate flex min-h-14 items-center justify-center overflow-hidden rounded-full bg-pearl px-8 text-base text-foreground shadow-pearl motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-active:group-enabled:scale-x-[1.02] motion-safe:group-active:group-enabled:scale-y-95">
        {/* H9: one clean edge. The sheen lies across the face and fades out before the words. */}
        <span
          aria-hidden="true"
          className="pearl-sheen absolute inset-0 -z-10 bg-[conic-gradient(from_var(--sheen),var(--pearl-a),var(--pearl-b),var(--pearl-c),var(--pearl-b),var(--pearl-a))] transition-[--sheen] duration-300 ease-out motion-safe:group-focus-visible:[--sheen:240deg] motion-safe:group-hover:[--sheen:240deg] motion-reduce:transition-none"
        />
        {children}
      </span>
    </button>
  );
}
