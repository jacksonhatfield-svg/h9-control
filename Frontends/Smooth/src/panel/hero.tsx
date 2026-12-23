import { cn } from "../smoothui/cn";
import MotionSwitch from "../smoothui/components/motion-switch";
import { useStore } from "../data/store";
import { HERO } from "./images";

const STATUS = {
  connecting: ["Connecting", ""],
  low: ["Connected", "Since 16:20"],
  off: ["Not connected", ""],
  paused: ["Connected", "Since 16:20"],
  playing: ["Connected", "Since 16:20"],
  reconnecting: ["Reconnecting", "Dropped at 16:52"],
} as const;

const OFF_NOTE = {
  iphone: "Handed to iPhone",
  stopped: "Stopped by you",
  timeout: "Out of reach",
} as const;

/** The product, a name and one line of state. Type keeps to the left column. */
export function Hero() {
  const { connected, live, offReason, pair, scene } = useStore();
  const [first, ...rest] = pair.label.split(" ");
  const [status, note] = STATUS[scene];
  const real =
    scene === "reconnecting" ? live?.lastSeen && `Dropped at ${live.lastSeen}` : connected ? live?.since && `Since ${live.since}` : "";
  const detail = scene === "off" ? OFF_NOTE[offReason] : live ? real || "" : note;

  return (
    <header className="relative h-[296px]" data-slot="hero">
      <img
        alt=""
        className={cn(
          "pointer-events-none absolute right-[17px] bottom-1 h-[288px] w-[230px] select-none object-contain transition-[opacity,filter] duration-300 dark:brightness-[1.12]",
          pair.value === "airpods" && "dark:brightness-90",
          !connected && "opacity-35 dark:opacity-55"
        )}
        data-slot="hero-image"
        draggable={false}
        key={pair.value}
        src={HERO[pair.value]}
      />
      <div className="relative flex h-full flex-col justify-between px-6 pt-5 pb-4">
        <div>
          <h1 className="-ml-0.5 font-light text-3xl outline-none" data-slot="hero-name" data-view-title="" tabIndex={-1}>
            {first}
            <br />
            {rest.join(" ")}
          </h1>
        </div>
        <MotionSwitch data-slot="hero-status" preset="status" scene={status + detail}>
          <p className="flex items-center gap-2">
            {scene === "off" ? null : (
              <span
                aria-hidden="true"
                className={cn("lamp", !connected && "[--lamp-beat:1.1s] [--lamp-colour:var(--lamp-wait)]")}
                data-slot="lamp"
              />
            )}
            {status}
          </p>
          <p className="h-4 text-muted-foreground text-xs">{detail}</p>
        </MotionSwitch>
      </div>
    </header>
  );
}
