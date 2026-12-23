import type { Track } from "../data/sample";

/**
 * Three original sleeves, drawn for this prototype. Flat colour, one idea each,
 * on a 240 unit square.
 */

/** Riverside: lines running side by side round a bend, one of them lit. */
function Riverside() {
  const centre = { x: 168, y: 72 };
  const radii = Array.from({ length: 13 }, (_, i) => 10 + i * 20);
  return (
    <>
      <rect fill="#123229" height="240" width="240" />
      <g fill="none" strokeWidth="10">
        {radii.map((r, i) => (
          <path
            d={`M${centre.x - r} -10V${centre.y}A${r} ${r} 0 0 0 ${centre.x} ${centre.y + r}H250`}
            key={r}
            stroke={i === 4 ? "#f1ebde" : "#3c8570"}
          />
        ))}
      </g>
    </>
  );
}

/** Moan: a circle, cut into strips and shaken out of line. */
function Moan() {
  const shifts = [0, 10, 26, 44, 26, -8, -34, -20, -6, 0];
  const cx = 120;
  const radius = 90;
  const strip = 18;
  return (
    <>
      <rect fill="#1b1614" height="240" width="240" />
      <defs>
        {shifts.map((_, i) => (
          <clipPath id={`moan-${i}`} key={i}>
            <rect height={strip - 3} width="240" x="0" y={30 + i * strip + 1.5} />
          </clipPath>
        ))}
      </defs>
      {shifts.map((shift, i) => (
        <g clipPath={`url(#moan-${i})`} key={i}>
          <circle cx={cx + shift} cy="120" fill={i === 4 ? "#efe6da" : "#d4482f"} r={radius} />
        </g>
      ))}
    </>
  );
}

/** Bakerman: loaves on a tray. */
function Bakerman() {
  const loaf = (x: number, y: number, fill: string, flip = false) => (
    <path
      d={flip ? `M${x} ${y}h80v40a40 40 0 0 1-80 0Z` : `M${x} ${y + 80}h80v-40a40 40 0 0 0-80 0Z`}
      fill={fill}
      key={`${x}-${y}`}
    />
  );
  return (
    <>
      <rect fill="#e2a72e" height="240" width="240" />
      {loaf(0, 0, "#f4ead3")}
      {loaf(80, 0, "#2b2015", true)}
      {loaf(160, 0, "#b87316")}
      {loaf(0, 80, "#2b2015", true)}
      {loaf(80, 80, "#f4ead3")}
      {loaf(160, 80, "#f4ead3", true)}
      {loaf(0, 160, "#b87316")}
      {loaf(80, 160, "#f4ead3", true)}
      {loaf(160, 160, "#2b2015")}
    </>
  );
}

/** For a real track that came with no picture: rings in its own colour. */
function Plain() {
  return (
    <>
      <rect fill="oklch(0.24 0.03 var(--art-hue, 80))" height="240" width="240" />
      <g fill="none" stroke="var(--tint)" strokeWidth="10">
        {[24, 48, 72, 96].map((radius) => (
          <circle cx="120" cy="120" key={radius} opacity={1 - radius / 140} r={radius} />
        ))}
      </g>
      <circle cx="120" cy="120" fill="#f1ebde" r="6" />
    </>
  );
}

const ART: Record<string, () => React.ReactNode> = { bakerman: Bakerman, moan: Moan, riverside: Riverside };

export function Artwork({ image, track }: { image?: string | null; track: Track }) {
  if (image) {
    return <img alt="" className="block size-full object-cover" draggable={false} src={image} />;
  }
  const Art = ART[track.id] ?? Plain;
  return (
    <svg aria-hidden="true" className="block size-full" viewBox="0 0 240 240">
      <Art />
    </svg>
  );
}
