import { useState } from "react";
import { PARTS, STARTING_POINTS } from "../data/sample";
import { useStore } from "../data/store";
import { cn } from "../smoothui/cn";
import MotionSwitch from "../smoothui/components/motion-switch";
import { Choice } from "./choice";
import { spell } from "./part-handle";
import { Stage } from "./stage";
import { Terrain } from "./terrain";
import { ViewHeader } from "./view-header";

const LOOKS = [
  { label: "Stage", value: "stage" },
  { label: "Terrain", value: "terrain" },
] as const;

export function SoundView() {
  const { comparing, connected, look, pair, playing, setComparing, setLook, setSound, sound, track } = useStore();
  const [active, setActive] = useState<number | null>(null);
  const start = STARTING_POINTS.find((point) => point.sound.every((value, part) => value === sound[part]));
  const Look = look === "stage" ? Stage : Terrain;
  const flat = sound.every((value) => value === 0);

  return (
    <div className="flex h-(--panel-height) flex-col" data-slot="sound-view">
      <ViewHeader title="Sound">
        <Choice label="Show sound as" onChange={setLook} options={LOOKS} value={look} />
      </ViewHeader>

      <MotionSwitch className="mt-2 max-[431px]:[zoom:0.86]" preset="skeleton" scene={look}>
        <Look active={active} onActive={setActive} />
      </MotionSwitch>

      <div className="mx-6 flex h-[72px] items-end justify-between border-border border-b pb-4" data-slot="sound-readout">
        {active === null ? (
          <>
            <p className="text-muted-foreground">
              {comparing
                ? "This is how it was recorded."
                : look === "stage"
                  ? "Bring a sound closer to hear more of it."
                  : "Raise a fader to hear more of a sound."}
            </p>
            {/* What the picture keeps time with. */}
            {connected && playing ? (
              <p className="text-muted-foreground tabular-nums" data-slot="tempo">
                {track.bpm} bpm
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="font-light text-3xl">{PARTS[active]}</p>
            <p className="font-light text-3xl tabular-nums">{spell(comparing ? 0 : (sound[active] ?? 0))}</p>
          </>
        )}
      </div>

      <div className="mx-6 mt-4">
        <h2 className="text-muted-foreground text-xs">Start from</h2>
        <Choice
          label="Start from"
          onChange={(label) => setSound(STARTING_POINTS.find((point) => point.label === label)?.sound ?? sound)}
          options={STARTING_POINTS.map(({ label }) => ({ label, value: label }))}
          value={start?.label ?? null}
        />
      </div>

      <div className="mx-6 mt-auto mb-6 flex items-center justify-between">
        <p className="text-muted-foreground text-xs">
          Saved for {pair.label}
          <br />
          Only changes sound from this Mac
        </p>
        <button
          aria-pressed={comparing}
          className={cn(
            "focus-ring h-11 touch-none select-none rounded-full bg-card px-5 shadow-pearl outline-none transition-[background-color,color,transform] active:scale-[0.98] disabled:cursor-default disabled:opacity-45",
            comparing && "bg-foreground text-panel"
          )}
          data-slot="compare"
          disabled={flat && !comparing}
          onBlur={() => setComparing(false)}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              setComparing(true);
            }
          }}
          onPointerCancel={() => setComparing(false)}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setComparing(true);
          }}
          onPointerUp={() => setComparing(false)}
          type="button"
        >
          Hold to compare
          <kbd className={cn("ml-3 font-sans text-xs", comparing ? "text-panel/70" : "text-muted-foreground")}>C</kbd>
        </button>
      </div>
    </div>
  );
}
