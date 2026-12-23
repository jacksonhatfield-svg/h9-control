import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../smoothui/cn";
import ContentSkeleton from "../smoothui/components/content-skeleton";
import MotionSwitch from "../smoothui/components/motion-switch";
import { useStore } from "../data/store";
import { AmbientLine } from "./ambient-line";

function Readout({
  instrument,
  label,
  loading,
  note,
  value,
  valueKey,
}: {
  instrument: ReactNode;
  label: string;
  loading: boolean;
  note: ReactNode;
  value: ReactNode;
  valueKey: string;
}) {
  return (
    <section
      aria-label={label}
      className="flex min-w-0 flex-col bg-card px-4 pt-3 pb-3"
      data-slot="readout"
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
      <ContentSkeleton className={cn("mt-0.5", typeof note === "string" && "w-fit")} loading={loading} shapeClassName="inset-y-0.5 rounded-sm">
        <div className="whitespace-nowrap text-muted-foreground text-xs">{note}</div>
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

const BUDS = ["Left", "Right", "Case"] as const;

export function BatteryReadout() {
  const { battery, charge, live, pair, scene } = useStore();
  const unread = live !== null && !live.batteryKnown;
  const low = scene === "low";
  const away = scene === "off" || scene === "reconnecting";
  const three = charge.length > 1;
  return (
    <Readout
      instrument={
        three ? (
          <div className="grid grid-cols-3 gap-2">
            {charge.map((value, index) => (
              <Level key={BUDS[index]} low={value < 15} share={value / 100} />
            ))}
          </div>
        ) : (
          <Level low={low} share={battery / 100} />
        )
      }
      label="Battery"
      loading={scene === "connecting" || unread}
      note={
        three ? (
          <span className="grid grid-cols-3 gap-2">
            {charge.map((value, index) => (
              <span key={BUDS[index]}>
                {BUDS[index]} {value}
              </span>
            ))}
          </span>
        ) : away ? (
          "When last connected"
        ) : (
          pair.timeLeft[low ? "low" : "normal"]
        )
      }
      value={<span className={cn(low && "text-low")}>{battery}%</span>}
      valueKey={String(battery)}
    />
  );
}

/** Noise cancelling while connected; the countdown while it is reconnecting. */
export function SecondReadout() {
  const { live, noiseCancelling, pair, scene, secondsLeft } = useStore();
  const shared = { loading: scene === "connecting" };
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
        instrument={live ? <Level share={0} /> : <Day />}
        label="Last connected"
        note={live ? (live.lastSeen ? "Today" : "Not since this app opened") : "Today, for 32 minutes"}
        value={live ? (live.lastSeen ?? "–") : "16:52"}
        valueKey="last"
      />
    );
  }
  return (
    <Readout
      loading={shared.loading || (live !== null && !live.noiseKnown)}
      instrument={<AmbientLine quiet={noiseCancelling} />}
      label="Noise cancelling"
      note={pair.gesture}
      value={
        noiseCancelling ? "On" : <span className={cn(pair.openMode.length > 4 && "text-lg")}>{pair.openMode}</span>
      }
      valueKey={noiseCancelling ? "on" : "off"}
    />
  );
}
