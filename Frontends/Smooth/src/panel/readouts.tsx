import { motion, useReducedMotion } from "motion/react";
import type { ReactNode, Ref } from "react";
import { cn } from "../smoothui/cn";
import ContentSkeleton from "../smoothui/components/content-skeleton";
import MotionSwitch from "../smoothui/components/motion-switch";
import { useStore } from "../data/store";
import { AmbientLine } from "./ambient-line";

function Readout({
  className,
  instrument,
  label,
  loading,
  note,
  ref,
  value,
  valueKey,
}: {
  className?: string;
  instrument: ReactNode;
  label: string;
  loading: boolean;
  note: string;
  ref?: Ref<HTMLElement>;
  value: ReactNode;
  valueKey: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn("flex min-w-0 flex-col bg-card px-4 pt-3 pb-3", className)}
      data-slot="readout"
      ref={ref}
    >
      <h2 className="text-muted-foreground text-xs" data-slot="readout-label">
        {label}
      </h2>
      <ContentSkeleton className="-ml-0.5 w-fit" loading={loading} shapeClassName="inset-y-2 left-0.5 rounded-sm">
        <MotionSwitch className="font-light text-3xl normal-nums" preset="drum" scene={valueKey}>
          <p className="pr-1">{value}</p>
        </MotionSwitch>
      </ContentSkeleton>
      <ContentSkeleton className="mt-0.5" loading={loading} shapeClassName="inset-y-2 rounded-none">
        {instrument}
      </ContentSkeleton>
      <ContentSkeleton className="mt-0.5 w-fit" loading={loading} shapeClassName="inset-y-0.5 rounded-sm">
        <p className="whitespace-nowrap text-muted-foreground text-xs">{note}</p>
      </ContentSkeleton>
    </section>
  );
}

function Level({ low = false, share }: { low?: boolean; share: number }) {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden="true" className="flex h-[18px] items-center">
      <div className="h-[1.5px] w-full bg-track">
        <motion.div
          animate={{ scaleX: share }}
          className={cn("h-full origin-left", low ? "bg-low" : "bg-foreground")}
          initial={false}
          transition={reduce ? { duration: 0 } : { duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
        />
      </div>
    </div>
  );
}

// Today on this Mac, from 13:00 to 17:00, as minutes from the start.
const LISTENING = [
  [30, 168],
  [200, 232],
] as const;

function Day() {
  return (
    <div aria-hidden="true" className="flex h-[18px] items-center">
      <div className="relative h-[1.5px] w-full bg-track">
        {LISTENING.map(([from, to]) => (
          <div
            className="absolute inset-y-0 bg-foreground"
            key={from}
            style={{ left: `${(from / 240) * 100}%`, width: `${((to - from) / 240) * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}

const NOTES = {
  connecting: "About 10 hours left",
  low: "Under 2 hours left",
  off: "When last connected",
  paused: "About 10 hours left",
  playing: "About 10 hours left",
  reconnecting: "When last connected",
} as const;

export function BatteryReadout({ ref }: { ref?: Ref<HTMLElement> }) {
  const { battery, scene } = useStore();
  const low = scene === "low";
  return (
    <Readout
      className="rounded-tl-xl"
      instrument={<Level low={low} share={battery / 100} />}
      label="Battery"
      loading={scene === "connecting"}
      note={NOTES[scene]}
      ref={ref}
      value={<span className={cn(low && "text-low")}>{battery}%</span>}
      valueKey={String(battery)}
    />
  );
}

/** Noise cancelling while connected; the countdown while it is reconnecting. */
export function SecondReadout({ ref }: { ref?: Ref<HTMLElement> }) {
  const { noiseCancelling, scene, secondsLeft } = useStore();
  const shared = { className: "rounded-tr-xl", loading: scene === "connecting", ref };
  if (scene === "reconnecting") {
    return (
      <Readout
        {...shared}
        instrument={<Level share={secondsLeft / 30} />}
        label="Trying for"
        note="Then it stops"
        value={
          <>
            <span className="tabular-nums">{secondsLeft}</span>
            <span className="ml-1.5 text-lg">seconds</span>
          </>
        }
        valueKey="countdown"
      />
    );
  }
  if (scene === "off") {
    return (
      <Readout
        {...shared}
        instrument={<Day />}
        label="Last connected"
        note="Today, for 32 minutes"
        value="16:52"
        valueKey="last"
      />
    );
  }
  return (
    <Readout
      {...shared}
      instrument={<AmbientLine quiet={noiseCancelling} />}
      label="Noise cancelling"
      note="Swipe ear cup to change"
      value={noiseCancelling ? "On" : "Off"}
      valueKey={noiseCancelling ? "on" : "off"}
    />
  );
}
