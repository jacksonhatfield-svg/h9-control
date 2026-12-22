import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef } from "react";

const WIDTH = 152;
const MIDDLE = 9;
const HEIGHT = 7;

/**
 * What the outside world sounds like. A wave when noise cancelling is off, and
 * a flat line when it is on. A readout: nothing here can be pressed.
 */
export function AmbientLine({ quiet }: { quiet: boolean }) {
  const reduce = useReducedMotion();
  const height = useMotionValue(quiet ? 0 : 1);
  const drift = useMotionValue(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current || reduce) {
      first.current = false;
      height.set(quiet ? 0 : 1);
      return;
    }
    const level = animate(height, quiet ? 0 : 1, { duration: 0.6, ease: [0.23, 1, 0.32, 1] });
    const travel = animate(drift, drift.get() + 6, { duration: 1.1, ease: [0.23, 1, 0.32, 1] });
    return () => {
      level.stop();
      travel.stop();
    };
  }, [quiet, reduce, height, drift]);

  const strength = useTransform(height, [0, 1], [0.4, 1]);
  const d = useTransform(() => {
    const points: string[] = [];
    for (let x = 0; x <= WIDTH; x += 1) {
      const edge = Math.sin((x / WIDTH) * Math.PI) ** 1.6;
      const wave = Math.sin(x * 0.42 + drift.get());
      points.push(`${x} ${(MIDDLE + wave * edge * HEIGHT * height.get()).toFixed(2)}`);
    }
    return `M${points.join("L")}`;
  });

  return (
    <svg aria-hidden="true" className="block h-[18px] w-full" preserveAspectRatio="none" viewBox={`0 0 ${WIDTH} 18`}>
      <motion.path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" style={{ opacity: strength }} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
