import { useReducedMotion } from "motion/react";
import AuroraCurtain from "../smoothui/components/aurora-curtain";
import { useStore } from "../data/store";

/**
 * Light rising from below the panel, behind frost. It takes its colours from the
 * artwork, dims and stops with the music, and goes out when nothing is connected.
 */
export function Backdrop() {
  const { connected, dark, playing, settings, track, view } = useStore();
  const reduce = useReducedMotion();
  const lit = settings.aurora && connected;
  // Small type sits straight on the light in the other views, so it steps back there.
  const strength = (playing ? 1 : 0.45) * (view === "main" ? (dark ? 0.62 : 0.9) : dark ? 0.38 : 0.72);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" data-slot="backdrop">
      {/* The source sits below the bottom edge, so only the beams come up. */}
      <AuroraCurtain
        bands={4}
        blur={0.55}
        className="absolute inset-x-[-12%] top-[-3%] bottom-[-34%] [&>div]:!absolute [&>div]:inset-0"
        colors={[...((dark && track.night) || track.light)]}
        ink={!dark}
        intensity={lit ? strength : 0}
        speed={lit && playing && !reduce ? 0.55 : 0}
      />
      <div className="frost absolute inset-0" />
    </div>
  );
}
