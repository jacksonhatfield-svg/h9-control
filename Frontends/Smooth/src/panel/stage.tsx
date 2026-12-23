import { useRef } from "react";
import { cn } from "../smoothui/cn";
import { PARTS, REACH } from "../data/sample";
import { useStore } from "../data/store";
import { TOP } from "./images";
import { PartHandle } from "./part-handle";
import { levelsAt, useSoundLoop } from "./sound-loop";

export const FIELD = { height: 408, width: 416 };
const EAR = { x: FIELD.width / 2, y: 344 };
const NEAR = 122;
const FAR = 274;
const ANGLES = [-39, -19.5, 0, 19.5, 39].map((degrees) => (degrees * Math.PI) / 180);

const radius = (decibels: number) => FAR - ((decibels + REACH) / (2 * REACH)) * (FAR - NEAR);
const place = (part: number, r: number) => {
  const angle = ANGLES[part] ?? 0;
  return { x: EAR.x + Math.sin(angle) * r, y: EAR.y - Math.cos(angle) * r };
};

/** The same distance all the way round. */
const arc = (r: number, reach = 1.32) =>
  `M${EAR.x - Math.sin(reach) * r} ${EAR.y - Math.cos(reach) * r}A${r} ${r} 0 0 1 ${EAR.x + Math.sin(reach) * r} ${EAR.y - Math.cos(reach) * r}`;

const ARCS = [6, 4, 2, 0, -2, -4, -6];

/**
 * The band from above, with you in the middle. Bring a part closer and there is
 * more of it. Parts only move towards you or away, because that is all this does.
 */
export function Stage({ active, onActive }: { active: number | null; onActive: (part: number | null) => void }) {
  const { connected, pair } = useStore();
  const handles = useRef<(HTMLDivElement | null)[]>([]);
  const discs = useRef<(HTMLSpanElement | null)[]>([]);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const shape = useRef<SVGPathElement>(null);

  useSoundLoop(({ bpm, energy, sound, time }) => {
    const levels = levelsAt(time, bpm);
    const points = sound.map((value, part) => {
      const at = place(part, radius(value));
      const handle = handles.current[part];
      if (handle) {
        handle.style.transform = `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px)`;
      }
      const disc = discs.current[part];
      if (disc) {
        // Closer is bigger, as it is in life.
        const near = (value + REACH) / (2 * REACH);
        const still = 0.5 + near * 0.46;
        const size = still + (levels[part] ?? 0) * energy * (0.08 + near * 0.16);
        disc.style.transform = `scale(${size.toFixed(3)})`;
        const label = labels.current[part];
        if (label) {
          const away = still * 22 + 19;
          const angle = ANGLES[part] ?? 0;
          label.style.transform = `translate(-50%, -50%) translate(${(Math.sin(angle) * (away + 8)).toFixed(1)}px, ${(-Math.cos(angle) * away).toFixed(1)}px)`;
        }
      }
      return at;
    });
    // One smooth line through the five, closed along the arc of "as recorded".
    const first = place(0, radius(sound[0] ?? 0));
    let path = `M${first.x} ${first.y}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const [before, from, to, after] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
      if (before && from && to && after) {
        path += `C${from.x + (to.x - before.x) / 6} ${from.y + (to.y - before.y) / 6} ${to.x - (after.x - from.x) / 6} ${to.y - (after.y - from.y) / 6} ${to.x} ${to.y}`;
      }
    }
    const right = place(4, radius(0));
    const left = place(0, radius(0));
    path += `L${right.x} ${right.y}A${radius(0)} ${radius(0)} 0 0 0 ${left.x} ${left.y}Z`;
    shape.current?.setAttribute("d", path);
  });

  return (
    <div className="relative" data-slot="stage" style={FIELD}>
      <svg aria-hidden="true" className="absolute inset-0" height={FIELD.height} viewBox={`0 0 ${FIELD.width} ${FIELD.height}`} width={FIELD.width}>
        <defs>
          <radialGradient cx={EAR.x} cy={EAR.y} gradientUnits="userSpaceOnUse" id="stage-fade" r={FAR + 20}>
            <stop offset="0.35" stopColor="white" />
            <stop offset="1" stopColor="white" stopOpacity="0.55" />
          </radialGradient>
          <mask id="stage-mask">
            <rect fill="url(#stage-fade)" height={FIELD.height} width={FIELD.width} />
          </mask>
        </defs>
        <g fill="none" mask="url(#stage-mask)" stroke="currentColor">
          {ARCS.map((value) => (
            <path d={arc(radius(value))} key={value} opacity={value === 0 ? 0.55 : 0.16} strokeWidth={value === 0 ? 1 : 0.75} />
          ))}
          {PARTS.map((name, part) => {
            const from = place(part, NEAR);
            const to = place(part, FAR);
            return (
              <path
                className="transition-opacity"
                d={`M${from.x} ${from.y}L${to.x} ${to.y}`}
                key={name}
                opacity={active === part ? 0.35 : 0}
                strokeWidth="1"
              />
            );
          })}
        </g>
        <path className="fill-tint" opacity="0.22" ref={shape} />
      </svg>
      <img
        alt=""
        className={cn(
          "pointer-events-none absolute w-[148px] -translate-x-1/2 -translate-y-1/2 select-none transition-opacity duration-300 dark:brightness-[1.35]",
          !connected && "opacity-35"
        )}
        draggable={false}
        src={TOP[pair.value]}
        style={{ left: EAR.x, top: EAR.y }}
      />
      {PARTS.map((name, part) => {
        const angle = ANGLES[part] ?? 0;
        return (
          <PartHandle
            className="top-0 left-0 size-0"
            key={name}
            onActive={onActive}
            orientation="vertical"
            part={part}
            ref={(node) => {
              handles.current[part] = node;
            }}
            toValue={(from, dx, dy) => {
              // How far the pointer went along this part's own line.
              const out = dx * Math.sin(angle) - dy * Math.cos(angle);
              return from - (out / (FAR - NEAR)) * 2 * REACH;
            }}
          >
            <span className="group/part absolute -top-6 -left-6 grid size-12 place-items-center rounded-full">
              <span
                className={cn(
                  "spun size-11 rounded-full shadow-disc outline-1 outline-transparent outline-offset-4 transition-[outline-color]",
                  active === part && "outline-foreground/50"
                )}
                ref={(node) => {
                  discs.current[part] = node;
                }}
              />
            </span>
            <span
              className={cn(
                "state-transition pointer-events-none absolute top-0 left-0 whitespace-nowrap text-xs",
                active === part ? "text-foreground" : "text-muted-foreground"
              )}
              ref={(node) => {
                labels.current[part] = node;
              }}
            >
              {name}
            </span>
          </PartHandle>
        );
      })}
    </div>
  );
}
