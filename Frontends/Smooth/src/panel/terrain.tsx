import { useRef } from "react";
import { cn } from "../smoothui/cn";
import { PARTS, REACH } from "../data/sample";
import { PartHandle } from "./part-handle";
import { levelsAt, useSoundLoop } from "./sound-loop";
import { FIELD } from "./stage";

const ROWS = 28;
const COLUMNS = 104;
/** Where −6 dB sits, and how far one decibel lifts a fader. */
const FLOOR = 356;
const STEP = 11;
const BACK = 104;
const MARGIN = 24;
/** One ridge for every quarter of a beat, so the ground rolls away in time. */
const BEATS_A_ROW = 0.25;
/** Where each fader stands across the field, 0 to 1, and how far its sound spreads. */
const CENTRES = [0.1, 0.3, 0.5, 0.7, 0.9];
const SPREAD = 0.088;
const MARKS = [6, 0, -6];

const levelY = (decibels: number) => FLOOR - (decibels + REACH) * STEP;
const acrossX = (x: number) => MARGIN + x * (FIELD.width - MARGIN * 2);

/** Fixed texture, so the ground has detail between the parts. */
const grain = (x: number) => 0.5 + 0.28 * Math.sin(x * 47) + 0.22 * Math.sin(x * 89 + 1.7);
const gain = (decibels: number) => 0.18 + (0.82 * (decibels + REACH)) / REACH;

function heightAt(x: number, levels: readonly number[], sound: readonly number[]) {
  let height = 0;
  for (let part = 0; part < CENTRES.length; part += 1) {
    const away = (x - (CENTRES[part] ?? 0)) / SPREAD;
    height += Math.exp(-0.5 * away * away) * gain(sound[part] ?? 0) * (0.34 + 0.46 * (levels[part] ?? 0));
  }
  return height * (0.72 + 0.28 * grain(x));
}

/** The response curve: through every fader, level beyond the first and last. */
function curve(x: number, sound: readonly number[]) {
  const last = CENTRES.length - 1;
  if (x <= (CENTRES[0] ?? 0)) {
    return sound[0] ?? 0;
  }
  for (let part = 0; part < last; part += 1) {
    const from = CENTRES[part] ?? 0;
    const to = CENTRES[part + 1] ?? 1;
    if (x <= to) {
      const share = 0.5 - 0.5 * Math.cos(((x - from) / (to - from)) * Math.PI);
      return (sound[part] ?? 0) * (1 - share) + (sound[part + 1] ?? 0) * share;
    }
  }
  return sound[last] ?? 0;
}

/** Five faders and the curve they make. The music rolls away behind them, a ridge every quarter beat. */
export function Terrain({ active, onActive }: { active: number | null; onActive: (part: number | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const handles = useRef<(HTMLDivElement | null)[]>([]);

  useSoundLoop(({ bpm, energy, sound, time }) => {
    const node = canvas.current;
    const context = node?.getContext("2d");
    if (!(node && context)) {
      return;
    }
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (node.width !== FIELD.width * ratio) {
      node.width = FIELD.width * ratio;
      node.height = FIELD.height * ratio;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, FIELD.width, FIELD.height);
    const style = getComputedStyle(node);
    const ink = style.color;
    const tint = style.getPropertyValue("--tint");
    const gap = (BEATS_A_ROW * 60) / bpm;
    context.lineJoin = "round";

    for (let row = ROWS; row >= 0; row -= 1) {
      const depth = row / ROWS;
      const base = FLOOR - (FLOOR - BACK) * (1 - (1 - depth) ** 1.35);
      const inset = MARGIN + depth * 34;
      const wide = FIELD.width - inset * 2;
      const front = row === 0;
      const levels = levelsAt(time - row * gap, bpm).map((level) => level * (0.25 + 0.75 * energy));
      const trace = () => {
        context.beginPath();
        for (let column = 0; column <= COLUMNS; column += 1) {
          const x = column / COLUMNS;
          const y = front ? levelY(curve(x, sound)) : base - heightAt(x, levels, sound) * 46 * (1 - depth * 0.45);
          context.lineTo(inset + x * wide, y);
        }
      };
      // Rub out what is behind this ridge, so the aurora still shows through.
      trace();
      context.lineTo(inset + wide, Math.max(base, FLOOR) + 14);
      context.lineTo(inset, Math.max(base, FLOOR) + 14);
      context.closePath();
      context.globalCompositeOperation = "destination-out";
      context.fillStyle = "#000";
      context.fill();
      context.globalCompositeOperation = "source-over";
      if (front) {
        const wash = context.createLinearGradient(0, levelY(REACH), 0, FLOOR + 14);
        wash.addColorStop(0, tint);
        wash.addColorStop(1, "transparent");
        context.globalAlpha = 0.5;
        context.fillStyle = wash;
        context.fill();
      }
      trace();
      context.globalAlpha = front ? 1 : 0.5 * (1 - depth) + 0.08;
      context.lineWidth = front ? 1.5 : 0.9;
      context.strokeStyle = ink;
      context.stroke();
      context.globalAlpha = 1;
    }

    // The scale: a line at each end of the travel and one where nothing is changed.
    context.strokeStyle = ink;
    context.lineWidth = 1;
    for (const mark of MARKS) {
      const y = Math.round(levelY(mark)) + 0.5;
      context.globalAlpha = mark === 0 ? 0.3 : 0.14;
      context.setLineDash(mark === 0 ? [] : [2, 4]);
      context.beginPath();
      context.moveTo(MARGIN + 22, y);
      context.lineTo(FIELD.width - MARGIN, y);
      context.stroke();
    }
    context.setLineDash([]);
    for (let part = 0; part < CENTRES.length; part += 1) {
      const x = Math.round(acrossX(CENTRES[part] ?? 0)) + 0.5;
      context.globalAlpha = 0.3;
      context.beginPath();
      context.moveTo(x, levelY(REACH));
      context.lineTo(x, FLOOR);
      context.stroke();
      // A tick for every two decibels.
      context.globalAlpha = 0.4;
      for (let decibels = -REACH; decibels <= REACH; decibels += 2) {
        const y = Math.round(levelY(decibels)) + 0.5;
        const half = decibels === 0 ? 7 : 3;
        context.beginPath();
        context.moveTo(x - half, y);
        context.lineTo(x + half, y);
        context.stroke();
      }
      const handle = handles.current[part];
      if (handle) {
        handle.style.transform = `translate(${x - 0.5}px, ${levelY(sound[part] ?? 0).toFixed(2)}px)`;
      }
    }
    context.globalAlpha = 1;
  });

  return (
    <div className="relative" data-slot="terrain" style={FIELD}>
      <canvas aria-hidden="true" className="absolute inset-0 size-full" ref={canvas} />
      {MARKS.map((mark) => (
        <span
          aria-hidden="true"
          className="absolute left-6 -translate-y-1/2 text-muted-foreground text-xs tabular-nums"
          key={mark}
          style={{ top: levelY(mark) }}
        >
          {mark > 0 ? `+${mark}` : mark < 0 ? `−${-mark}` : "0"}
        </span>
      ))}
      {PARTS.map((name, part) => (
        <PartHandle
          className="top-0 left-0 size-0"
          key={name}
          onActive={onActive}
          orientation="vertical"
          part={part}
          ref={(node) => {
            handles.current[part] = node;
          }}
          toValue={(from, _, dy) => from - dy / STEP}
        >
          {/* A fader cap: a block to hold, with a line across it to read the level by. */}
          <span className="absolute -top-6 -left-6 grid size-12 place-items-center rounded-full">
            <span
              className={cn(
                "fader-cap grid h-[14px] w-8 place-items-center rounded-[4px] bg-foreground transition-transform",
                active === part && "scale-110"
              )}
            >
              <span className="h-px w-5 bg-panel/70" />
            </span>
          </span>
        </PartHandle>
      ))}
      {PARTS.map((name, part) => (
        <span
          aria-hidden="true"
          className={cn(
            "state-transition absolute -translate-x-1/2 text-xs",
            active === part ? "text-foreground" : "text-muted-foreground"
          )}
          key={name}
          style={{ left: acrossX(CENTRES[part] ?? 0), top: FLOOR + 14 }}
        >
          {name}
        </span>
      ))}
    </div>
  );
}
