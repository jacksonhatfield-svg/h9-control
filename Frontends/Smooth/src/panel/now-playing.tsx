import { PresenceContext } from "motion/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { cn } from "../smoothui/cn";
import ContentSkeleton from "../smoothui/components/content-skeleton";
import MotionSwitch from "../smoothui/components/motion-switch";
import RollingText from "../smoothui/components/rolling-text";
import { post } from "../data/live";
import { activityFor } from "../data/sample";
import { useStore } from "../data/store";
import { Artwork } from "./artwork";
import { NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph } from "./glyphs";

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const spoken = (seconds: number) =>
  `${Math.floor(seconds / 60)} minutes ${Math.floor(seconds % 60)} seconds`;

const transport =
  "focus-ring state-transition grid size-9 place-items-center rounded-full text-foreground outline-none hover:bg-muted active:bg-track";

function Player() {
  const { live, playing, scene, setPlaying, skip, track } = useStore();
  const loading = scene === "connecting";
  const [elapsed, setElapsed] = useState(track.start);
  const [direction, setDirection] = useState<1 | -1>(1);
  const shown = useRef(track.id);

  useEffect(() => {
    if (shown.current !== track.id) {
      shown.current = track.id;
      setElapsed(0);
    }
  }, [track.id]);

  useEffect(() => {
    if (!playing || live) {
      return;
    }
    const timer = window.setInterval(() => setElapsed((at) => at + 1), 1000);
    return () => window.clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (!live && elapsed >= track.length) {
      skip(1);
    }
  }, [elapsed, track.length, skip]);

  const go = (by: 1 | -1) => {
    setDirection(by);
    // Like Music: back to the start first, then to the track before.
    if (!live && by === -1 && elapsed > 3) {
      setElapsed(0);
      return;
    }
    skip(by);
  };
  const at = Math.min(live ? live.position : elapsed, track.length);

  return (
    <div className="flex h-[164px] gap-4 p-4">
      <ContentSkeleton className="size-[132px] shrink-0 rounded-sm" loading={loading}>
        <MotionSwitch
          className="size-[132px] overflow-hidden rounded-sm"
          preset="page"
          reverse={direction === -1}
          scene={track.id}
        >
          <div className="size-[132px]">
            <Artwork image={live?.artwork} track={track} />
          </div>
        </MotionSwitch>
      </ContentSkeleton>
      <div className="flex min-w-0 flex-1 flex-col">
        <ContentSkeleton className="-mt-1 w-fit" loading={loading} shapeClassName="inset-y-1.5 rounded-sm">
          <p className="whitespace-nowrap font-light text-lg" data-slot="track-title">
            {/* An AnimatePresence higher up would otherwise cancel the roll. */}
            <PresenceContext value={null}>
              <RollingText
                duration={260}
                key={track.id}
                rampLength={3}
                stagger={18}
                text={track.title}
                trigger={shown.current === track.id ? "manual" : "mount"}
              />
            </PresenceContext>
          </p>
        </ContentSkeleton>
        <MotionSwitch className="text-muted-foreground text-xs" preset="skeleton" scene={track.id}>
          {[track.artist, track.album].map((line) => (
            <ContentSkeleton className="w-fit max-w-full" key={line} loading={loading} shapeClassName="inset-y-0.5 rounded-sm">
              <p className="truncate">{line}</p>
            </ContentSkeleton>
          ))}
        </MotionSwitch>
        <ContentSkeleton className="mt-auto" loading={loading} shapeClassName="inset-y-[10.5px] rounded-none">
          <div className="flex items-center gap-2 text-muted-foreground text-xs">
            <span className="w-7">{clock(at)}</span>
            <input
              aria-label="Position in track"
              aria-valuetext={spoken(at)}
              className="line-slider min-w-0"
              max={track.length}
              min={0}
              onChange={(event) =>
                live ? post({ type: "seek", value: Number(event.target.value) }) : setElapsed(Number(event.target.value))
              }
              step={5}
              style={{ "--at": `${(at / track.length) * 100}%` } as CSSProperties}
              type="range"
              value={at}
            />
            <span className="w-7 text-right">{clock(track.length)}</span>
          </div>
        </ContentSkeleton>
        <div className={cn("-mx-2 -mb-1.5 flex items-center justify-between transition-opacity", loading && "opacity-30")}>
          <button aria-label="Previous" className={transport} disabled={loading} onClick={() => go(-1)} type="button">
            <PreviousGlyph className="size-5" />
          </button>
          <button
            aria-label={playing ? "Pause" : "Play"}
            className={transport}
            disabled={loading}
            onClick={() => setPlaying(!playing)}
            type="button"
          >
            {playing ? <PauseGlyph className="size-6" /> : <PlayGlyph className="size-6" />}
          </button>
          <button aria-label="Next" className={transport} disabled={loading} onClick={() => go(1)} type="button">
            <NextGlyph className="size-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function Activity({ rows }: { rows: number }) {
  const { live, scene, offReason } = useStore();
  return (
    <ol data-slot="activity">
      {(live ? live.activity : activityFor(scene, offReason))
        .slice(0, rows)
        .map(({ time, text }, index) => (
          <li
            className={cn("flex h-(--row,28px) items-center gap-4 text-xs", index === 0 ? "text-foreground" : "text-muted-foreground")}
            key={`${index}-${time}-${text}`}
          >
            <time className="w-8">{time}</time>
            {text}
          </li>
        ))}
    </ol>
  );
}

export function NowPlaying() {
  const { scene } = useStore();
  const off = scene === "off";
  return (
    <section
      aria-label={off ? "Activity" : "Now playing"}
      className="col-span-2 h-[164px] bg-card"
      data-slot="now-playing"
    >
      <MotionSwitch preset="skeleton" scene={off ? "activity" : "player"}>
        {off ? (
          <div className="px-4 pt-4">
            <h2 className="mb-1 text-muted-foreground text-xs">Activity</h2>
            <Activity rows={4} />
          </div>
        ) : (
          <Player />
        )}
      </MotionSwitch>
    </section>
  );
}
