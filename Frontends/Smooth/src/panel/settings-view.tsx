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
  { label: "General", value: "general" },
] as const;

/** An ordinary switch, for the settings that have no key. */
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      aria-checked={on}
      aria-label={label}
      className={cn(
        "focus-ring relative h-[18px] w-[30px] rounded-full outline-none transition-colors",
        on ? "bg-foreground" : "bg-input"
      )}
      onClick={() => onChange(!on)}
      role="switch"
      type="button"
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-[14px] rounded-full bg-card shadow-[0_1px_2px_oklch(0_0_0/0.3)] transition-transform",
          on && "translate-x-3"
        )}
      />
    </button>
  );
}

/** One of a few values, side by side. */
function Pick<Value extends string | number>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: Value) => void;
  options: readonly { label: string; value: Value }[];
  value: Value;
}) {
  return (
    <span aria-label={label} className="-mr-2 flex" role="radiogroup">
      {options.map((option) => (
        <button
          aria-checked={option.value === value}
          className={cn(
            "focus-ring state-transition h-6 rounded-full px-2 tabular-nums outline-none",
            option.value === value ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
          key={option.value}
          onClick={() => onChange(option.value)}
          role="radio"
          type="button"
        >
          {option.label}
        </button>
      ))}
    </span>
  );
}

function Option({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex h-9 w-full items-center justify-between bg-card px-4" data-slot="option">
      <span>{label}</span>
      {children}
    </div>
  );
}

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
  const { chooseHeadphones, live, options, pair, setOption, setSetting, settings } = useStore();
  const [list, setList] = useState<(typeof LISTS)[number]["value"]>("switches");
  const [pointed, setPointed] = useState<string | null>(null);
  const lit = held ?? pointed;

  const general = [
    {
      element: (
        <Option label="Open at login">
          <Toggle label="Open at login" on={options.openAtLogin} onChange={(on) => setOption("openAtLogin", on)} />
        </Option>
      ),
      id: "login",
    },
    {
      element: (
        <Option label="Battery in the menu bar">
          <Toggle label="Battery in the menu bar" on={options.menuBarBattery} onChange={(on) => setOption("menuBarBattery", on)} />
        </Option>
      ),
      id: "menu-bar",
    },
    {
      element: (
        <Option label="Appearance">
          <Pick
            label="Appearance"
            onChange={(value) => setOption("appearance", value)}
            options={[
              { label: "Auto", value: "auto" },
              { label: "Light", value: "light" },
              { label: "Dark", value: "dark" },
            ]}
            value={options.appearance}
          />
        </Option>
      ),
      id: "appearance",
    },
    {
      element: (
        <Option label="Warn when battery reaches">
          <Pick
            label="Warn when battery reaches"
            onChange={(value) => setOption("warnAt", value)}
            options={([10, 15, 20] as const).map((value) => ({ label: `${value}%`, value }))}
            value={options.warnAt}
          />
        </Option>
      ),
      id: "warn",
    },
    {
      element: (
        <Option label="Stop reconnecting after">
          <Pick
            label="Stop reconnecting after"
            onChange={(value) => setOption("tryFor", value)}
            options={([15, 30, 60] as const).map((value) => ({ label: `${value} s`, value }))}
            value={options.tryFor}
          />
        </Option>
      ),
      id: "try",
    },
    {
      element: (
        <Option label="Firmware">
          <span className="text-muted-foreground tabular-nums">{live ? "–" : pair.value === "h9" ? "5.0.1" : "6F21"}</span>
        </Option>
      ),
      id: "firmware",
    },
  ];

  const rows =
    list === "general"
      ? general
      : list === "switches"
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
          onValueChange={(value) => value && value !== (live ? live.device : pair.value) && chooseHeadphones(value)}
          options={live ? live.devices : [...HEADPHONES]}
          placeholder="Choose a pair"
          value={live ? (live.device ?? "") : pair.value}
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
