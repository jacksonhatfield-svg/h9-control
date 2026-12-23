import { type ReactNode, useState } from "react";
import { cn } from "../smoothui/cn";
import GlowHover from "../smoothui/components/glow-hover-card";
import MotionSwitch from "../smoothui/components/motion-switch";
import ResponsiveCombobox from "../smoothui/components/responsive-combobox";
import { ACTIONS, SWITCHES } from "../data/keys";
import { HEADPHONES } from "../data/sample";
import { useStore } from "../data/store";
import { Choice } from "./choice";
import { Keyboard } from "./keyboard";
import { Activity } from "./now-playing";
import { ViewHeader } from "./view-header";

const LISTS = [
  { label: "Switches", value: "switches" },
  { label: "Shortcuts", value: "shortcuts" },
] as const;

function State({ on }: { on: boolean }) {
  return (
    <MotionSwitch className="w-6 text-right" preset="drum" scene={on ? "on" : "off"}>
      <span className={cn("block", on ? "text-foreground" : "text-muted-foreground")}>{on ? "On" : "Off"}</span>
    </MotionSwitch>
  );
}

function Row({
  children,
  keys,
  lit,
  on,
  onClick,
  wide,
}: {
  children: ReactNode;
  keys: string;
  lit?: boolean;
  on?: boolean;
  onClick?: () => void;
  /** Leaves room for more than one key. */
  wide?: boolean;
}) {
  const inside = (
    <>
      <kbd className={cn("text-left font-sans text-muted-foreground", wide ? "w-[68px]" : "w-7")}>{keys}</kbd>
      <span className="flex-1 text-left">{children}</span>
      {on === undefined ? null : <State on={on} />}
    </>
  );
  const look = cn("flex h-9 w-full items-center px-4 transition-colors", lit ? "bg-primary" : "bg-card");
  return onClick ? (
    <button aria-pressed={on} className={cn(look, "focus-ring outline-none focus-visible:ring-inset")} data-slot="setting" onClick={onClick} type="button">
      {inside}
    </button>
  ) : (
    <div className={look} data-slot="setting">
      {inside}
    </div>
  );
}

export function SettingsView({ held }: { held: string | null }) {
  const { chooseHeadphones, pair, setSetting, settings } = useStore();
  const [list, setList] = useState<(typeof LISTS)[number]["value"]>("switches");
  const [pointed, setPointed] = useState<string | null>(null);
  const lit = held ?? pointed;

  const rows =
    list === "switches"
      ? SWITCHES.map(({ key, label, setting }) => ({
          element: (
            <Row keys={key} lit={lit === key} on={settings[setting]} onClick={() => setSetting(setting, !settings[setting])}>
              {label}
            </Row>
          ),
          id: key,
        }))
      : [
          ...ACTIONS.map(({ keys, label }) => ({
            element: (
              <Row wide keys={keys.join(" ")} lit={lit !== null && keys.includes(lit)}>
                {label}
              </Row>
            ),
            id: label,
          })),
          {
            element: (
              <Row wide keys="⌃⌥⌘H" on={settings.recovery} onClick={() => setSetting("recovery", !settings.recovery)}>
                Reconnect, from any app
              </Row>
            ),
            id: "recovery",
          },
        ];

  return (
    <div className="flex h-(--panel-height) flex-col" data-slot="settings-view">
      <ViewHeader title="Settings" />
      <div className="flex flex-1 flex-col px-6 pb-6">
        <ResponsiveCombobox
          className="mt-3"
          label="Headphones"
          onValueChange={(value) => value && value !== pair.value && chooseHeadphones(value)}
          options={[...HEADPHONES]}
          placeholder="Choose a pair"
          value={pair.value}
        />
        <div className="mt-6 max-[431px]:[zoom:0.84]">
          <Keyboard held={held} onPoint={setPointed} />
        </div>
        <div className="mt-3.5">
          <Choice label="Show" onChange={setList} options={LISTS} value={list} />
        </div>
        <GlowHover
          className="mt-1.5 grid gap-px overflow-hidden rounded-xl plate"
          glowIntensity={0.06}
          items={rows}
          maskSize={280}
        />
        <section aria-labelledby="activity" className="mt-auto [--row:23px]">
          <h2 className="mb-0.5 text-muted-foreground text-xs" id="activity">
            Activity
          </h2>
          <Activity rows={4} />
        </section>
      </div>
    </div>
  );
}
