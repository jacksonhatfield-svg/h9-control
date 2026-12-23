import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AS_RECORDED,
  HEADPHONES,
  type OffReason,
  type Pair,
  type PairId,
  SAVED_SOUND,
  type SceneId,
  SCENES,
  type Sound,
  type Track,
  TRACKS,
} from "./sample";

const RETRY_SECONDS = 30;
const CONNECT_MS = 2400;
const ISLAND_MS = 6000;

export type View = "main" | "settings" | "sound" | "listening";
export type SoundLook = "tone" | "terrain";
export interface Preset {
  label: string;
  sound: Sound;
}
export type IslandEvent = "connected" | "reconnecting" | "low" | "iphone" | null;

export interface Settings {
  reconnect: boolean;
  useForSound: boolean;
  pauseMusic: boolean;
  lowWarning: boolean;
  notices: boolean;
  aurora: boolean;
  /** Control, Option, Command and H, from any app. */
  recovery: boolean;
}

/** The ordinary settings: a few choices, not switches. */
export interface Options {
  openAtLogin: boolean;
  menuBarBattery: boolean;
  appearance: "auto" | "light" | "dark";
  /** Battery percentage the warning comes at. */
  warnAt: 10 | 15 | 20;
  /** Seconds of trying to reconnect before it stops. */
  tryFor: 15 | 30 | 60;
}

interface Store {
  options: Options;
  setOption: <Key extends keyof Options>(key: Key, value: Options[Key]) => void;
  scene: SceneId;
  setScene: (scene: SceneId) => void;
  /** Headphones are there and answering. */
  connected: boolean;
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  battery: number;
  noiseCancelling: boolean;
  swipe: () => void;
  secondsLeft: number;
  offReason: OffReason;
  act: () => void;
  track: Track;
  skip: (by: 1 | -1) => void;
  volume: number;
  setVolume: (volume: number) => void;
  settings: Settings;
  setSetting: (key: keyof Settings, on: boolean) => void;
  pair: Pair;
  /** Each battery the headphones report. `battery` is the lowest one in use. */
  charge: readonly number[];
  chooseHeadphones: (value: string) => void;
  /** Decibels for each part of the music, for the current pair. */
  sound: Sound;
  setSound: (sound: Sound) => void;
  setPart: (part: number, value: number) => void;
  /** Sounds you have named, for the current pair. */
  presets: readonly Preset[];
  savePreset: (label: string) => void;
  removePreset: (label: string) => void;
  /** While held, the music plays as recorded. */
  comparing: boolean;
  setComparing: (comparing: boolean) => void;
  look: SoundLook;
  setLook: (look: SoundLook) => void;
  view: View;
  setView: (view: View) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  dark: boolean;
  setDark: (dark: boolean) => void;
  island: IslandEvent;
  /** Shows the island for this state again. */
  replay: () => void;
  holdIsland: (held: boolean) => void;
}

const Context = createContext<Store | null>(null);

export function useStore() {
  const store = useContext(Context);
  if (!store) {
    throw new Error("useStore needs a StoreProvider");
  }
  return store;
}

function readHash() {
  const parts = window.location.hash.slice(1).split("&");
  const scene = SCENES.find(({ id }) => id === parts[0])?.id ?? "playing";
  return {
    scene,
    dark: parts.includes("dark")
      ? true
      : parts.includes("light")
        ? false
        : parts[0] === "" && window.matchMedia("(prefers-color-scheme: dark)").matches,
    view: (["settings", "sound", "listening"] as const).find((view) => parts.includes(view)) ?? ("main" as const),
    look: parts.includes("terrain") ? ("terrain" as const) : ("tone" as const),
    pair: parts.includes("airpods") ? ("airpods" as const) : ("h9" as const),
    track: Math.max(0, TRACKS.findIndex(({ id }) => parts.includes(id))),
  };
}

const islandFor = (scene: SceneId, offReason: OffReason): IslandEvent => {
  switch (scene) {
    case "playing":
      return "connected";
    case "reconnecting":
      return "reconnecting";
    case "low":
      return "low";
    case "off":
      return offReason === "iphone" ? "iphone" : null;
    default:
      return null;
  }
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readHash);
  const [scene, setSceneOnly] = useState<SceneId>(initial.scene);
  const [playing, setPlaying] = useState(initial.scene === "playing" || initial.scene === "low");
  const [noiseCancelling, setNoiseCancelling] = useState(initial.scene !== "paused");
  const [secondsLeft, setSecondsLeft] = useState(RETRY_SECONDS);
  const [offReason, setOffReason] = useState<OffReason>("iphone");
  const [trackIndex, setTrackIndex] = useState(initial.track);
  const [volume, setVolume] = useState(46);
  const [settings, setSettings] = useState<Settings>({
    reconnect: true,
    useForSound: true,
    pauseMusic: false,
    lowWarning: true,
    notices: true,
    aurora: true,
    recovery: true,
  });
  const [options, setOptions] = useState<Options>({
    appearance: "auto",
    menuBarBattery: true,
    openAtLogin: true,
    tryFor: 30,
    warnAt: 15,
  });
  const [pairId, setPairId] = useState<PairId>(initial.pair);
  const [sounds, setSounds] = useState(SAVED_SOUND);
  const [saved, setSaved] = useState<Record<PairId, readonly Preset[]>>({ airpods: [], h9: [] });
  const [comparing, setComparing] = useState(false);
  const [look, setLook] = useState<SoundLook>(initial.look);
  const [view, setView] = useState<View>(initial.view);
  const [open, setOpen] = useState(true);
  const [dark, setDark] = useState(initial.dark);
  const [island, setIsland] = useState<IslandEvent>(null);
  const [islandHeld, holdIsland] = useState(false);
  const [showing, setShowing] = useState(0);

  const track = TRACKS[trackIndex] ?? (TRACKS[0] as Track);
  const pair = HEADPHONES.find(({ value }) => value === pairId) ?? HEADPHONES[0];
  const charge = pair.charge[scene === "low" ? "low" : "normal"];
  const connected = scene === "playing" || scene === "paused" || scene === "low";

  const enter = useCallback((next: SceneId, reason: OffReason = "iphone") => {
    setSceneOnly(next);
    setOffReason(reason);
    setPlaying(next === "playing" || next === "low");
    setNoiseCancelling(next !== "paused");
    setSecondsLeft(RETRY_SECONDS);
    setIsland(islandFor(next, reason));
    setShowing((count) => count + 1);
  }, []);

  // The island arrives a beat after the page does.
  const firstScene = useRef(initial.scene);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsland(islandFor(firstScene.current, "iphone")), 500);
    return () => window.clearTimeout(timer);
  }, []);

  // Most island events leave by themselves. Reconnecting stays until it ends.
  useEffect(() => {
    if (!island || island === "reconnecting" || islandHeld) {
      return;
    }
    const timer = window.setTimeout(() => setIsland(null), ISLAND_MS);
    return () => window.clearTimeout(timer);
  }, [island, islandHeld, showing]);

  useEffect(() => {
    if (scene !== "reconnecting") {
      return;
    }
    const timer = window.setInterval(() => setSecondsLeft((left) => Math.max(0, left - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [scene]);
  useEffect(() => {
    if (scene === "reconnecting" && secondsLeft === 0) {
      enter("off", "timeout");
    }
  }, [scene, secondsLeft, enter]);

  // Pressing Connect finishes by itself. Choosing the state in the preview holds it.
  const finishing = useRef(0);
  const connect = useCallback(() => {
    enter("connecting");
    window.clearTimeout(finishing.current);
    finishing.current = window.setTimeout(() => enter("playing"), CONNECT_MS);
  }, [enter]);
  const setScene = useCallback(
    (next: SceneId) => {
      window.clearTimeout(finishing.current);
      enter(next);
    },
    [enter]
  );

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const [light, chroma, hue] = track.tint;
    style.setProperty("--art-light", String(light));
    style.setProperty("--art-chroma", String(chroma));
    style.setProperty("--art-hue", String(hue));
    // No music on these headphones, no colour.
    style.setProperty("--art-colour", scene === "off" ? "0" : "1");
  }, [track.tint, scene]);
  useEffect(() => {
    const hash = `#${[scene, view !== "main" && view, view === "sound" && look === "terrain" && look, pairId === "airpods" && pairId, dark && "dark"].filter(Boolean).join("&")}`;
    try {
      window.history.replaceState(null, "", hash);
    } catch {
      // Some browsers refuse this for a page opened from disk.
    }
  }, [scene, view, look, pairId, dark]);
  useEffect(() => {
    const follow = () => {
      const next = readHash();
      setScene(next.scene);
      setView(next.view);
      setLook(next.look);
      setPairId(next.pair);
      setDark(next.dark);
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [setScene]);

  const store = useMemo<Store>(
    () => ({
      scene,
      setScene,
      connected,
      playing,
      setPlaying,
      // The case doesn't count: it is not what you are listening with.
      battery: Math.min(...charge.slice(0, 2)),
      charge,
      noiseCancelling,
      swipe: () => setNoiseCancelling((on) => !on),
      secondsLeft,
      offReason,
      act: () => {
        if (scene === "off") {
          connect();
        } else if (scene === "reconnecting" || scene === "connecting") {
          window.clearTimeout(finishing.current);
          enter("off", "stopped");
        } else {
          enter("off", "iphone");
        }
      },
      track,
      skip: (by) => setTrackIndex((index) => (index + by + TRACKS.length) % TRACKS.length),
      volume,
      setVolume,
      settings,
      setSetting: (key, on) => setSettings((all) => ({ ...all, [key]: on })),
      options,
      setOption: (key, value) => {
        setOptions((all) => ({ ...all, [key]: value }));
        if (key === "appearance") {
          setDark(value === "auto" ? window.matchMedia("(prefers-color-scheme: dark)").matches : value === "dark");
        }
      },
      pair,
      chooseHeadphones: (value) => {
        const next = HEADPHONES.find((option) => option.value === value);
        if (next) {
          setPairId(next.value);
          connect();
        }
      },
      sound: sounds[pairId] ?? AS_RECORDED,
      setSound: (sound) => setSounds((all) => ({ ...all, [pairId]: sound })),
      setPart: (part, value) =>
        setSounds((all) => ({ ...all, [pairId]: all[pairId].map((old, index) => (index === part ? value : old)) })),
      presets: saved[pairId],
      savePreset: (label) =>
        setSaved((all) => ({
          ...all,
          [pairId]: [...all[pairId].filter((one) => one.label !== label), { label, sound: sounds[pairId] }],
        })),
      removePreset: (label) => setSaved((all) => ({ ...all, [pairId]: all[pairId].filter((one) => one.label !== label) })),
      comparing,
      setComparing,
      look,
      setLook,
      view,
      setView,
      open,
      setOpen,
      dark,
      setDark,
      island,
      replay: () => {
        setIsland(islandFor(scene, offReason));
        setShowing((count) => count + 1);
      },
      holdIsland,
    }),
    [
      scene,
      setScene,
      connected,
      playing,
      noiseCancelling,
      secondsLeft,
      offReason,
      connect,
      enter,
      track,
      volume,
      settings,
      options,
      pair,
      pairId,
      charge,
      sounds,
      saved,
      comparing,
      look,
      view,
      open,
      dark,
      island,
    ]
  );

  return <Context value={store}>{children}</Context>;
}
