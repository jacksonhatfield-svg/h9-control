import { useRef } from "react";
import { cn } from "../smoothui/cn";
import { PARTS, REACH } from "../data/sample";
import { PartHandle } from "./part-handle";
import { levelsAt, useSoundLoop } from "./sound-loop";
import { FIELD } from "./stage";

const ROWS = 32;
const COLUMNS = 104;
const FRONT = 336;
const BACK = 88;
const MARGIN = 24;
const GAP = 0.075;
/** Where each part sits across the field, 0 to 1, and how wide it spreads. */
const CENTRES = [0.1, 0.3, 0.5, 0.7, 0.9];
const SPREAD = 0.088;
const LIFT = 100;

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

/** The front edge is the sound you chose. The music rolls away behind it. */
const edge = (x: number, sound: readonly number[]) => {
  let height = 0;
  for (let part = 0; part < CENTRES.length; part += 1) {
    const away = (x - (CENTRES[part] ?? 0)) / SPREAD;
    height += Math.exp(-0.5 * away * away) * (gain(sound[part] ?? 0) / gain(REACH));
  }
  return height * LIFT;
};

export function Terrain({ active, onActive }: { active: number | null; onActive: (part: number | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const handles = useRef<(HTMLDivElement | null)[]>([]);

  useSoundLoop(({ energy, sound, time }) => {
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
    context.lineJoin = "round";

    for (let row = ROWS; row >= 0; row -= 1) {
      const depth = row / ROWS;
      const base = FRONT - (FRONT - BACK) * (1 - (1 - depth) ** 1.35);
      const inset = MARGIN + depth * 34;
      const wide = FIELD.width - inset * 2;
      const front = row === 0;
      const levels = levelsAt(time - row * GAP).map((level) => level * (0.25 + 0.75 * energy));
      const trace = () => {
        context.beginPath();
        for (let column = 0; column <= COLUMNS; column += 1) {
          const x = column / COLUMNS;
          const rise = front ? edge(x, sound) : heightAt(x, levels, sound) * 46 * (1 - depth * 0.45);
          context.lineTo(inset + x * wide, base - rise);
        }
      };
      // Rub out what is behind this ridge, so the aurora still shows through.
      trace();
      context.lineTo(inset + wide, base + 14);
      context.lineTo(inset, base + 14);
      context.closePath();
      context.globalCompositeOperation = "destination-out";
      context.fillStyle = "#000";
      context.fill();
      context.globalCompositeOperation = "source-over";
      if (front) {
        context.globalAlpha = 0.24;
        context.fillStyle = tint;
        context.fill();
      }
      trace();
      context.globalAlpha = front ? 1 : 0.62 * (1 - depth) + 0.1;
      context.lineWidth = front ? 1.5 : 0.9;
      context.strokeStyle = ink;
      context.stroke();
      context.globalAlpha = 1;
    }
    for (let part = 0; part < CENTRES.length; part += 1) {
      const x = CENTRES[part] ?? 0;
      const handle = handles.current[part];
      if (handle) {
        handle.style.transform = `translate(${MARGIN + x * (FIELD.width - MARGIN * 2)}px, ${(FRONT - edge(x, sound)).toFixed(2)}px)`;
      }
    }
  });

  return (
    <div className="relative" data-slot="terrain" style={FIELD}>
      <canvas aria-hidden="true" className="absolute inset-0 size-full" ref={canvas} />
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
          toValue={(from, _, dy) => from - (dy / LIFT) * 2 * REACH}
        >
          <span className="absolute -top-6 -left-6 grid size-12 place-items-center rounded-full">
            <span
              className={cn(
                "size-3 rounded-full bg-foreground transition-transform",
                active === part && "scale-150"
              )}
            />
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
          style={{ left: MARGIN + (CENTRES[part] ?? 0) * (FIELD.width - MARGIN * 2), top: FRONT + 14 }}
        >
          {name}
        </span>
      ))}
    </div>
  );
}
