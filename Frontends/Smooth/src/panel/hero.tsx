import { SlidersHorizontalIcon } from "lucide-react";
import type { Ref } from "react";
import { cn } from "../smoothui/cn";
import MotionSwitch from "../smoothui/components/motion-switch";
import { useStore } from "../data/store";
import { heroImage } from "./images";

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
export function Hero({ settingsRef }: { settingsRef: Ref<HTMLButtonElement> }) {
  const { connected, headphones, headphonesName, offReason, scene, setView } = useStore();
  const [name = "", pair] = headphonesName.split(", ");
  const [first, ...rest] = name.split(" ");
  const [status, note] = STATUS[scene];
  const detail = scene === "off" ? OFF_NOTE[offReason] : note;

  return (
    <header className="relative h-80" data-slot="hero">
      {headphones === "airpods" ? (
        <p className="absolute right-6 bottom-4 text-muted-foreground text-xs">No picture for this pair</p>
      ) : (
        <img
          alt=""
          className={cn(
            "pointer-events-none absolute right-[17px] bottom-1 h-[312px] w-[250px] max-[431px]:h-[290px] max-[431px]:w-[232px] select-none object-contain transition-[opacity,filter] duration-300 dark:brightness-[1.12]",
            !connected && "opacity-35 dark:opacity-55"
          )}
          data-slot="hero-image"
          draggable={false}
          src={heroImage}
        />
      )}
      <div className="relative flex h-full flex-col justify-between px-6 pt-5 pb-4">
        <div>
          <h1 className="-ml-0.5 font-light text-3xl" data-slot="hero-name">
            {first}
            <br />
            {rest.join(" ")}
          </h1>
          {pair ? <p className="mt-1 text-muted-foreground">Studio pair</p> : null}
        </div>
        <MotionSwitch data-slot="hero-status" preset="status" scene={status + detail}>
          <p>{status}</p>
          <p className="h-4 text-muted-foreground text-xs">{detail}</p>
        </MotionSwitch>
      </div>
      <button
        aria-label="Settings"
        className="focus-ring state-transition absolute top-5 right-4 grid size-9 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground"
        onClick={() => setView("settings")}
        ref={settingsRef}
        title="Settings"
        type="button"
      >
        <SlidersHorizontalIcon aria-hidden="true" className="size-[18px]" strokeWidth={1.25} />
      </button>
    </header>
  );
}
