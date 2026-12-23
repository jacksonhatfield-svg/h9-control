import { useEffect, useRef, useState } from "react";
import { type Settings, useStore } from "./store";

/** Settings you switch by pressing one key. */
export const SWITCHES: readonly { key: string; label: string; setting: Exclude<keyof Settings, "recovery"> }[] = [
  { key: "R", label: "Reconnect after a drop", setting: "reconnect" },
  { key: "U", label: "Use for sound on connect", setting: "useForSound" },
  { key: "P", label: "Pause music on disconnect", setting: "pauseMusic" },
  { key: "B", label: "Low battery warning", setting: "lowWarning" },
  { key: "N", label: "Notices under the menu bar", setting: "notices" },
  { key: "A", label: "Aurora behind the panel", setting: "aurora" },
];

/** Keys that do something once. */
export const ACTIONS: readonly { keys: readonly string[]; label: string }[] = [
  { keys: ["Space"], label: "Play or pause" },
  { keys: ["←", "→"], label: "Previous or next track" },
  { keys: ["↑", "↓"], label: "Volume" },
  { keys: ["H"], label: "Hand over, connect or stop" },
  { keys: ["S", "L"], label: "Sound, Listening" },
];

const NAMES: Record<string, string> = {
  " ": "Space",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
};

/** Whether the thing in focus needs this key for itself. */
function taken(target: EventTarget | null, key: string) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.closest('input:not([type="range"], [type="radio"]), textarea, [contenteditable], [role="listbox"]')) {
    return true;
  }
  if (key === "Space") {
    return target.closest("button, a, input") !== null;
  }
  return "←→↑↓".includes(key) && target.closest('input, [role="slider"]') !== null;
}

/**
 * Single keys, live while the panel is open. Returns the key held down now, so
 * the drawn keyboard can follow the real one, and the last switch thrown.
 */
export function useKeys() {
  const store = useStore();
  const latest = useRef(store);
  latest.current = store;
  const [held, setHeld] = useState<string | null>(null);
  const [thrown, setThrown] = useState<{ count: number; label: string; on: boolean } | null>(null);

  useEffect(() => {
    if (!store.open) {
      return;
    }
    const down = (event: KeyboardEvent) => {
      const key = NAMES[event.key] ?? event.key.toUpperCase();
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || taken(event.target, key)) {
        return;
      }
      const now = latest.current;
      setHeld(key);
      if (key === "↑" || key === "↓") {
        event.preventDefault();
        now.setVolume(Math.min(100, Math.max(0, now.volume + (key === "↑" ? 5 : -5))));
        return;
      }
      if (key === "C" && now.view === "sound") {
        now.setComparing(true);
        return;
      }
      if (event.repeat) {
        return;
      }
      const found = SWITCHES.find((item) => item.key === key);
      if (found) {
        const on = !now.settings[found.setting];
        now.setSetting(found.setting, on);
        setThrown((last) => ({ count: (last?.count ?? 0) + 1, label: found.label, on }));
        return;
      }
      switch (key) {
        case "Space":
          event.preventDefault();
          if (now.connected) {
            now.setPlaying(!now.playing);
          }
          break;
        case "←":
          now.skip(-1);
          break;
        case "→":
          now.skip(1);
          break;
        case "H":
          now.act();
          break;
        case "S":
          now.setView(now.view === "sound" ? "main" : "sound");
          break;
        case "L":
          now.setView(now.view === "listening" ? "main" : "listening");
          break;
        case ",":
          now.setView(now.view === "settings" ? "main" : "settings");
          break;
        default:
      }
    };
    const up = () => {
      setHeld(null);
      latest.current.setComparing(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", up);
    };
  }, [store.open]);

  useEffect(() => {
    if (!thrown) {
      return;
    }
    const timer = window.setTimeout(() => setThrown(null), 1600);
    return () => window.clearTimeout(timer);
  }, [thrown]);

  return { held, thrown };
}
