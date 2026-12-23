import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { AS_RECORDED } from "../data/sample";
import { useStore } from "../data/store";

const BPM = 96;

/** Stand-in for the live signal: how loud each part is at a moment, 0 to 1. */
export function levelsAt(time: number): number[] {
  const beat = (time * BPM) / 60;
  const since = (every: number, offset = 0) => (((beat + offset) % every) + every) % every;
  const drift = (rate: number, phase: number) => 0.5 + 0.5 * Math.sin(time * rate + phase);
  return [
    Math.exp(-4.5 * since(1)) * (since(4) < 1 ? 1 : 0.8),
    0.35 + 0.4 * Math.exp(-2.2 * since(1, 0.5)) + 0.2 * drift(1.1, 0),
    0.2 + 0.65 * drift(2.3, 1) * drift(0.7, 2) + 0.12 * drift(9, 0),
    0.3 + 0.45 * drift(0.9, 4) * drift(1.7, 1),
    0.15 + 0.6 * Math.exp(-7 * since(0.5, 0.25)),
  ];
}

export interface Frame {
  /** Decibels on show, on their way to the chosen sound. */
  sound: number[];
  /** How awake the music is: 1 playing, 0 at rest. */
  energy: number;
  time: number;
}

/**
 * Runs `draw` while anything moves: the music, or a change of sound. Values ease
 * towards their target, so a starting point or Compare glides instead of jumping.
 */
export function useSoundLoop(draw: (frame: Frame) => void) {
  const { comparing, connected, playing, sound } = useStore();
  const reduce = useReducedMotion();
  const drawing = useRef(draw);
  drawing.current = draw;
  const frame = useRef<Frame | null>(null);
  const goal = comparing ? AS_RECORDED : sound;
  const awake = playing && connected && !reduce;

  useEffect(() => {
    frame.current ??= { energy: awake ? 1 : 0, sound: [...goal], time: 12 };
    const now = frame.current;
    let request = 0;
    let last = performance.now();
    const tick = (at: number) => {
      const step = Math.min(0.05, Math.max(0, (at - last) / 1000));
      last = at;
      const share = reduce ? 1 : 1 - Math.exp(-step / 0.06);
      let gap = 0;
      now.sound = now.sound.map((value, part) => {
        const to = goal[part] ?? 0;
        gap = Math.max(gap, Math.abs(to - value));
        return value + (to - value) * share;
      });
      const energy = awake ? 1 : 0;
      gap = Math.max(gap, Math.abs(energy - now.energy));
      now.energy += (energy - now.energy) * (reduce ? 1 : 1 - Math.exp(-step / 0.25));
      now.time += step * now.energy;
      drawing.current(now);
      if (awake || gap > 0.004) {
        request = requestAnimationFrame(tick);
      }
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [awake, goal, reduce]);
}
