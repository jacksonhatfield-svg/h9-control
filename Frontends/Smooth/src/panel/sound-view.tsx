import { useState } from "react";
import { PARTS, STARTING_POINTS } from "../data/sample";
import { useStore } from "../data/store";
import { cn } from "../smoothui/cn";
import MotionSwitch from "../smoothui/components/motion-switch";
import { Choice } from "./choice";
import { spell } from "./part-handle";
import { Terrain } from "./terrain";
import { Tone, toneWords } from "./tone";
import { ViewHeader } from "./view-header";

const LOOKS = [
  { label: "Tone", value: "tone" },
  { label: "Terrain", value: "terrain" },
] as const;

export function SoundView() {
  const { comparing, connected, look, pair, playing, presets, removePreset, savePreset, setComparing, setLook, setSound, sound, track } =
    useStore();
  const [naming, setNaming] = useState<string | null>(null);
  const points = [...STARTING_POINTS, ...presets];
  const [active, setActive] = useState<number | null>(null);
  const start = points.find((point) => point.sound.every((value, part) => value === sound[part]));
  const Look = look === "tone" ? Tone : Terrain;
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
                : look === "tone"
                  ? "Move the disc to change the sound."
                  : "Raise a fader to hear more of a sound."}
            </p>
            {/* What the picture keeps time with. */}
            {connected && playing ? (
              <p className="text-muted-foreground tabular-nums" data-slot="tempo">
                {track.bpm} bpm
              </p>
            ) : null}
          </>
        ) : look === "tone" ? (
          toneWords(comparing ? [0, 0, 0, 0, 0] : sound).map((word) => (
            <p className="font-light text-3xl" key={word}>
              {word}
            </p>
          ))
        ) : (
          <>
            <p className="font-light text-3xl">{PARTS[active]}</p>
            <p className="font-light text-3xl tabular-nums">{spell(comparing ? 0 : (sound[active] ?? 0))}</p>
          </>
        )}
      </div>

      <div className="mx-6 mt-4" data-slot="presets">
        <h2 className="text-muted-foreground text-xs">Start from</h2>
        {naming === null ? (
          <div className="flex flex-wrap items-center gap-x-5">
            <Choice
              className="contents"
              label="Start from"
              onChange={(label) => setSound(points.find((point) => point.label === label)?.sound ?? sound)}
              options={points.map(({ label }) => ({ label, value: label }))}
              value={start?.label ?? null}
            />
            {/* A sound of your own can be kept; one you kept can be let go. */}
            {start ? (
              presets.includes(start) ? (
                <button className="focus-ring state-transition ml-auto h-8 rounded-sm text-muted-foreground outline-none hover:text-foreground" onClick={() => removePreset(start.label)} type="button">
                  Remove
                </button>
              ) : null
            ) : (
              <button className="focus-ring state-transition ml-auto h-8 rounded-sm outline-none" onClick={() => setNaming("")} type="button">
                Save this sound
              </button>
            )}
          </div>
        ) : (
          <form
            className="flex h-8 items-center gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              const label = naming.trim();
              if (label && !STARTING_POINTS.some((point) => point.label === label)) {
                savePreset(label);
                setNaming(null);
              }
            }}
          >
            <input
              aria-label="Name this sound"
              autoFocus
              className="h-8 min-w-0 flex-1 border-input border-b bg-transparent outline-none placeholder:text-muted-foreground focus:border-foreground"
              maxLength={18}
              onChange={(event) => setNaming(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  setNaming(null);
                }
              }}
              placeholder="Name this sound"
              value={naming}
            />
            <button className="focus-ring state-transition h-8 rounded-sm text-muted-foreground outline-none hover:text-foreground" onClick={() => setNaming(null)} type="button">
              Cancel
            </button>
            <button className="focus-ring h-8 rounded-sm outline-none disabled:opacity-45" disabled={!naming.trim()} type="submit">
              Save
            </button>
          </form>
        )}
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
