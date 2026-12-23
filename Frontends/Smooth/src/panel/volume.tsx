import { Volume1Icon } from "lucide-react";
import type { CSSProperties } from "react";
import { useStore } from "../data/store";

export function Volume() {
  const { setVolume, volume } = useStore();
  return (
    <section
      aria-label="Volume"
      className="col-span-2 flex h-12 items-center gap-3 bg-card px-4 text-muted-foreground text-xs"
      data-slot="volume"
    >
      <Volume1Icon aria-hidden="true" className="-ml-0.5 size-[18px] shrink-0" strokeWidth={1.25} />
      <input
        aria-label="Volume"
        aria-valuetext={`${volume}%`}
        className="line-slider"
        max={100}
        min={0}
        onChange={(event) => setVolume(Number(event.target.value))}
        style={{ "--at": `${volume}%`, "--fill": "var(--tint)" } as CSSProperties}
        type="range"
        value={volume}
      />
      <span className="w-8 text-right">{volume}%</span>
    </section>
  );
}
