import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../smoothui/cn";
import { StatusIsland } from "../smoothui/components/dynamic-island/status-island";
import type { PairId } from "../data/sample";
import { useStore } from "../data/store";
import { HeadphonesGlyph } from "./glyphs";
import { BADGE } from "./images";

/** Neutral light for events that have nothing to do with the music. */
const NEUTRAL = ["#6f6d69", "#c9c6c0", "#f4f2ee"] as const;

function Pill({ figure, low, text }: { figure?: ReactNode; low?: boolean; text: string }) {
  return (
    <span className="flex h-9 items-center gap-2.5 whitespace-nowrap px-3.5 text-sm">
      <HeadphonesGlyph className="size-[18px]" />
      <span>{text}</span>
      {figure ? <span className={cn("ml-3 tabular-nums", low ? "text-low" : "text-muted-foreground")}>{figure}</span> : null}
    </span>
  );
}

function Detail({ figure, low, note, pair, title }: { figure?: ReactNode; low?: boolean; note: string; pair: PairId; title: string }) {
  return (
    <span className="flex w-[304px] max-w-[calc(100vw-2.5rem)] items-center gap-3.5 py-3 pr-4 pl-3 text-left">
      <span className="relative size-12 shrink-0 overflow-hidden rounded-full">
        {/* The ear cup, cropped to its disc; or both AirPods. */}
        <img
          alt=""
          className={
            pair === "h9"
              ? "absolute -top-[90px] left-1/2 w-[63px] max-w-none -translate-x-1/2 brightness-[2.2]"
              : "absolute inset-0 size-full object-contain"
          }
          draggable={false}
          src={BADGE[pair]}
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm">{title}</span>
        <span className="text-muted-foreground text-xs">{note}</span>
      </span>
      {figure ? <span className={cn("font-light text-lg tabular-nums", low && "text-low")}>{figure}</span> : null}
    </span>
  );
}

export function Island() {
  const { battery, holdIsland, island: event, pair, playing, secondsLeft, settings, track } = useStore();
  // Both can be switched off in Settings.
  const island = settings.notices && (event !== "low" || settings.lowWarning) ? event : null;
  const reduce = useReducedMotion();
  const name = pair.label;
  const shared = { pair: pair.value };

  const content = {
    connected: {
      detail: <Detail figure={`${battery}%`} {...shared} note={pair.timeLeft.normal} title={name} />,
      label: `${name} connected, battery ${battery}%`,
      pill: <Pill figure={`${battery}%`} text="Connected" />,
    },
    iphone: {
      detail: <Detail {...shared} note="Now free for your iPhone" title={name} />,
      label: "Handed over to iPhone",
      pill: <Pill text="Handed over to iPhone" />,
    },
    low: {
      detail: <Detail figure={`${battery}%`} low {...shared} note={pair.timeLeft.low} title={name} />,
      label: `Battery low, ${battery}%`,
      pill: <Pill figure={`${battery}%`} low text="Battery low" />,
    },
    reconnecting: {
      detail: <Detail figure={`${secondsLeft} s`} {...shared} note="Connection dropped at 16:52" title={`Reconnecting ${name}`} />,
      label: "Reconnecting",
      pill: <Pill figure={<span className="inline-block w-7 text-right">{secondsLeft} s</span>} text="Reconnecting" />,
    },
  };
  const now = island ? content[island] : null;

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center">
        <AnimatePresence>
          {island && now ? (
            <motion.div
              animate={{ y: 0 }}
              className="pointer-events-auto"
              exit={{ transition: { duration: reduce ? 0 : 0.25, ease: [0.645, 0.045, 0.355, 1] }, y: "-110%" }}
              initial={{ y: reduce ? 0 : "-110%" }}
              key="island"
              onBlur={() => holdIsland(false)}
              onFocus={() => holdIsland(true)}
              onPointerEnter={() => holdIsland(true)}
              onPointerLeave={() => holdIsland(false)}
              transition={{ duration: reduce ? 0 : 0.45, ease: [0.23, 1, 0.32, 1] }}
            >
              <StatusIsland
                className="rounded-t-none rounded-b-2xl border-0 shadow-[0_8px_24px_-8px_oklch(0_0_0/0.45)]"
                detail={now.detail}
                label={now.label}
                palette={playing ? track.light : NEUTRAL}
                pill={now.pill}
                sceneKey={island}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <p className="sr-only" role="status">
        {now?.label}
      </p>
    </>
  );
}
