import { type PointerEvent, useRef } from "react";
import { cn } from "../smoothui/cn";
import { type Sound, TONE_SHAPES, TONE_WORDS } from "../data/sample";
import { useStore } from "../data/store";
import { levelsAt, useSoundLoop } from "./sound-loop";

export const FIELD = { height: 408, width: 416 };
const PAD = { left: 24, size: 368, top: 12 };
/** How close to the edge the puck's centre may go. */
const INSET = 30;
const TRAVEL = PAD.size / 2 - INSET;
/** Decibels the loudest part moves at the far end of one axis. */
const DEPTH = 3;

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((total, value, index) => total + value * (b[index] ?? 0), 0);
const limit = (value: number) => Math.min(1, Math.max(-1, value));

/** Where a sound sits on the two axes, each −1 to 1. The nearest place, if the faders made it. */
export function toneOf(sound: Sound): [number, number] {
  const [tilt, lift] = TONE_SHAPES;
  return [limit(dot(sound, tilt) / (DEPTH * dot(tilt, tilt))), limit(dot(sound, lift) / (DEPTH * dot(lift, lift)))];
}
/** The sound at a place on the two axes. */
const soundAt = (x: number, y: number): Sound =>
  TONE_SHAPES[0].map((tilt, part) => Math.round((x * tilt + y * (TONE_SHAPES[1][part] ?? 0)) * DEPTH * 10) / 10);

/** A word for each axis, or one for the middle. */
export function toneWords(sound: Sound): string[] {
  const [x, y] = toneOf(sound);
  const words = [x > 0.12 ? TONE_WORDS.right : x < -0.12 ? TONE_WORDS.left : null, y > 0.12 ? TONE_WORDS.top : y < -0.12 ? TONE_WORDS.bottom : null];
  const said = words.filter((word) => word !== null) as string[];
  return said.length ? said : ["As recorded"];
}

/**
 * Two axes, four quarters, one puck. Across is warm to bright; up is relaxed to
 * energetic. The light under the puck keeps time with the music.
 */
export function Tone({ active, onActive }: { active: number | null; onActive: (part: number | null) => void }) {
  const { setSound, sound } = useStore();
  const puck = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  useSoundLoop(({ bpm, energy, sound: shown, time }) => {
    const [x, y] = toneOf(shown);
    const at = `translate(${(PAD.size / 2 + x * TRAVEL).toFixed(2)}px, ${(PAD.size / 2 - y * TRAVEL).toFixed(2)}px)`;
    if (puck.current) {
      puck.current.style.transform = at;
    }
    if (light.current) {
      const levels = levelsAt(time, bpm);
      const beat = ((levels[0] ?? 0) * 0.6 + (levels[2] ?? 0) * 0.4) * energy;
      light.current.style.transform = `${at} scale(${(0.82 + beat * 0.36).toFixed(3)})`;
      light.current.style.opacity = (0.28 + 0.3 * energy + 0.3 * beat).toFixed(3);
    }
  });

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = pad.current?.getBoundingClientRect();
    if (box) {
      const scale = box.width / PAD.size;
      setSound(
        soundAt(
          limit((event.clientX - box.left - box.width / 2) / (TRAVEL * scale)),
          limit(-(event.clientY - box.top - box.height / 2) / (TRAVEL * scale))
        )
      );
    }
  };
  const [x, y] = toneOf(sound);

  return (
    <div className="relative" data-slot="tone" style={FIELD}>
      <div
        className="absolute touch-none overflow-hidden rounded-xl bg-card shadow-plate"
        onLostPointerCapture={() => {
          dragging.current = false;
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          dragging.current = true;
          puck.current?.focus({ preventScroll: true });
          move(event);
        }}
        onPointerMove={(event) => dragging.current && move(event)}
        ref={pad}
        style={{ height: PAD.size, left: PAD.left, top: PAD.top, width: PAD.size }}
      >
        {/* The light the music throws, under everything. */}
        <span aria-hidden="true" className="tone-light absolute -top-[110px] -left-[110px] size-[220px] rounded-full" ref={light} />
        {/* The two axes, and a dot wherever a tenth of the way falls. */}
        <span aria-hidden="true" className="tone-grid absolute inset-0" />
        <span aria-hidden="true" className="absolute inset-x-[68px] top-1/2 h-px bg-input" />
        <span aria-hidden="true" className="absolute inset-y-9 left-1/2 w-px bg-input" />
        <span aria-hidden="true" className="-translate-x-1/2 absolute top-3 left-1/2 text-muted-foreground text-xs">
          {TONE_WORDS.top}
        </span>
        <span aria-hidden="true" className="-translate-x-1/2 absolute bottom-3 left-1/2 text-muted-foreground text-xs">
          {TONE_WORDS.bottom}
        </span>
        <span aria-hidden="true" className="-translate-y-1/2 absolute top-1/2 left-4 text-muted-foreground text-xs">
          {TONE_WORDS.left}
        </span>
        <span aria-hidden="true" className="-translate-y-1/2 absolute top-1/2 right-4 text-muted-foreground text-xs">
          {TONE_WORDS.right}
        </span>
        <div
          aria-label="Tone"
          aria-valuemax={100}
          aria-valuemin={-100}
          aria-valuenow={Math.round(x * 100)}
          aria-valuetext={toneWords(sound).join(", ")}
          className="group absolute top-0 left-0 size-0 cursor-grab outline-none active:cursor-grabbing"
          data-slot="puck"
          onBlur={() => onActive(null)}
          onDoubleClick={() => setSound(soundAt(0, 0))}
          onFocus={() => onActive(0)}
          onKeyDown={(event) => {
            const by = { ArrowDown: [0, -0.1], ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1] }[event.key];
            if (by) {
              event.preventDefault();
              setSound(soundAt(limit(x + (by[0] ?? 0)), limit(y + (by[1] ?? 0))));
            } else if (event.key === "Delete" || event.key === "Home") {
              event.preventDefault();
              setSound(soundAt(0, 0));
            }
          }}
          onPointerEnter={() => onActive(0)}
          onPointerLeave={(event) => {
            if (document.activeElement !== event.currentTarget) {
              onActive(null);
            }
          }}
          ref={puck}
          role="slider"
          tabIndex={0}
        >
          {/* A dot of the artwork's colour, ringed in the card's own. Nothing dark. */}
          <span className="absolute -top-6 -left-6 grid size-12 place-items-center rounded-full">
            <span
              className={cn(
                "tone-puck size-7 rounded-full bg-tint outline-2 outline-transparent outline-offset-4 transition-[outline-color,transform] group-focus-visible:outline-ring",
                active !== null && "scale-115"
              )}
            />
          </span>
        </div>
      </div>
    </div>
  );
}
