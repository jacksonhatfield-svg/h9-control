import { ChevronLeftIcon } from "lucide-react";
import { type ReactNode, type Ref, useId } from "react";
import { cn } from "../smoothui/cn";
import GlowHover from "../smoothui/components/glow-hover-card";
import LatchKey from "../smoothui/components/latch-key";
import MorphToggle from "../smoothui/components/morph-toggle";
import ResponsiveCombobox from "../smoothui/components/responsive-combobox";
import { HEADPHONES } from "../data/sample";
import { useStore } from "../data/store";
import { Activity } from "./now-playing";

function Key({ children, onPressedChange, pressed }: { children: string; onPressedChange: (on: boolean) => void; pressed: boolean }) {
  return (
    <LatchKey
      capClassName="block rounded-md border-0 bg-linear-to-b from-key-top to-key-face p-3.5 text-left shadow-key transition-shadow duration-200 data-[latched=true]:shadow-key-down"
      className="h-[168px] w-full rounded-xl bg-smooth-900 p-1.5 pt-2.5 shadow-well"
      lift={{ rotateX: 5, y: -4 }}
      lightClassName="top-4 right-3.5 size-1.5 shadow-none data-[on=true]:shadow-none"
      onPressedChange={onPressedChange}
      pressed={pressed}
    >
      <span className="flex h-full flex-col justify-between">
        <span aria-hidden="true" className="text-muted-foreground text-xs">{pressed ? "On" : "Off"}</span>
        <span className="text-balance text-sm">{children}</span>
      </span>
    </LatchKey>
  );
}

function Row({
  children,
  className,
  note,
  ref,
  setting,
}: {
  children: string;
  className: string;
  note: ReactNode;
  ref?: Ref<HTMLDivElement>;
  setting: "lowWarning" | "shortcut";
}) {
  const { setSetting, settings } = useStore();
  const id = useId();
  const on = settings[setting];
  return (
    <div className={cn("flex h-14 items-center justify-between bg-card px-4", className)} data-slot="setting" ref={ref}>
      <label className="flex-1 cursor-pointer" htmlFor={id}>
        {children}
      </label>
      <span className="mr-4 text-muted-foreground text-xs">{note}</span>
      <MorphToggle
        checked={on}
        className={on ? "dark:[--thumb:var(--panel)]" : "dark:[--thumb:oklch(0.86_0_0)]"}
        id={id}
        onChange={(next) => setSetting(setting, next)}
        variant="morph"
      />
    </div>
  );
}

const ROWS = [
  {
    element: (
      <Row className="rounded-t-xl" note="At 15%" setting="lowWarning">
        Low battery warning
      </Row>
    ),
    id: "low",
  },
  {
    element: (
      <Row className="rounded-b-xl" note={<kbd className="font-sans tracking-[0.12em]">⌃⌥⌘H</kbd>} setting="shortcut">
        Recovery shortcut
      </Row>
    ),
    id: "shortcut",
  },
];

export function SettingsView({ backRef }: { backRef: Ref<HTMLButtonElement> }) {
  const { chooseHeadphones, headphones, setSetting, settings, setView } = useStore();
  return (
    <div className="flex h-(--panel-height) flex-col px-6 pb-6" data-slot="settings-view">
      <header className="flex items-center gap-1 pt-5">
        <button
          aria-label="Back"
          className="focus-ring state-transition -ml-2.5 grid size-9 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground"
          onClick={() => setView("main")}
          ref={backRef}
          title="Back"
          type="button"
        >
          <ChevronLeftIcon aria-hidden="true" className="size-5" strokeWidth={1.25} />
        </button>
        <h1 className="font-light text-lg">Settings</h1>
      </header>

      <ResponsiveCombobox
        className="mt-6"
        label="Headphones"
        onValueChange={(value) => value && value !== headphones && chooseHeadphones(value)}
        options={HEADPHONES}
        placeholder="Find a pair"
        value={headphones}
      />

      <div className="mt-8 grid grid-cols-2 gap-4">
        <Key onPressedChange={(on) => setSetting("reconnect", on)} pressed={settings.reconnect}>
          Reconnect after a drop
        </Key>
        <Key onPressedChange={(on) => setSetting("useForSound", on)} pressed={settings.useForSound}>
          Use H9 for sound on connect
        </Key>
      </div>

      <GlowHover
        className="mt-8 grid gap-px rounded-xl bg-border ring-[0.5px] ring-border"
        glowIntensity={0.08}
        items={ROWS}
        maskSize={320}
      />

      <section aria-labelledby="activity" className="mt-8 [--row:32px]">
        <h2 className="mb-1 text-muted-foreground text-xs" id="activity">
          Activity
        </h2>
        <Activity rows={5} />
      </section>
    </div>
  );
}
