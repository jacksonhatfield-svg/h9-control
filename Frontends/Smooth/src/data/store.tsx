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
import { coloursFor, hueFromWords, LIVE, post, useBridge } from "./live";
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
  type HistoryEvent,
  type Track,
  TRACKS,
} from "./sample";

/** What only the Mac app knows. Null in the preview. */
export interface Live {
  /** False until the headphones have answered. */
  batteryKnown: boolean;
  noiseKnown: boolean;
  since: string | null;
  lastSeen: string | null;
  /** Seconds into the track. */
  position: number;
  /** Whether Music has a track at all. */
  music: boolean;
  artwork: string | null;
  activity: HistoryEvent[];
  devices: { label: string; value: string }[];
  device: string | null;
}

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
  live: Live | null;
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

const NOTHING = { album: "", artist: "Open Music to start", length: 1, playing: false, position: 0, title: "Nothing playing" };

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

  useEffect(() => {
    if (LIVE) {
      return;
    }
    const hash = `#${[scene, view !== "main" && view, view === "sound" && look === "terrain" && look, pairId === "airpods" && pairId, dark && "dark"].filter(Boolean).join("&")}`;
    try {
      window.history.replaceState(null, "", hash);
    } catch {
      // Some browsers refuse this for a page opened from disk.
    }
  }, [scene, view, look, pairId, dark]);
  useEffect(() => {
    const follow = () => {
      if (LIVE) {
        return;
      }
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

  const sample = useMemo<Store>(
    () => ({
      live: null,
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

  // Inside the Mac app, what it reports replaces the sample; what you do is sent back to it.
  const bridge = useBridge();
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => setSystemDark(media.matches);
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, []);
  const [nudged, setNudged] = useState<{ volume: number; until: number } | null>(null);

  const store = useMemo<Store>(() => {
    const now = bridge.state;
    if (!LIVE) {
      return sample;
    }
    if (!now) {
      // The app has not spoken yet: show the panel waiting.
      return { ...sample, connected: false, island: null, live: null, playing: false, scene: "connecting" };
    }
    const music = now.music ?? NOTHING;
    const up = now.phase === "connected";
    const battery = now.battery ?? 0;
    const hours = Math.max(1, Math.round((battery / 100) * 14));
    const words = `${music.artist} ${music.album || music.title}`;
    const liveTrack: Track = {
      album: music.album,
      artist: music.artist,
      bpm: 96,
      id: `${music.title}|${music.artist}|${music.album}`,
      length: Math.max(1, music.length),
      start: 0,
      title: music.title,
      ...(bridge.colours ?? coloursFor(hueFromWords(words), now.music && !bridge.artwork ? 1 : 0)),
    };
    const appearance = now.options.appearance;
    return {
      ...sample,
      act: () => post({ type: "act" }),
      battery,
      charge: [battery],
      chooseHeadphones: (value) => post({ type: "choose", value }),
      connected: up,
      dark: appearance === "auto" ? systemDark : appearance === "dark",
      holdIsland: (held) => post({ held: Boolean(held), type: "hold" }),
      island: now.island,
      live: {
        activity: now.activity,
        artwork: bridge.artwork,
        batteryKnown: now.battery !== null,
        device: now.device,
        devices: now.devices,
        lastSeen: now.lastSeen,
        music: now.music !== null,
        noiseKnown: now.noiseCancelling !== null,
        position: music.position,
        since: now.since,
      },
      noiseCancelling: now.noiseCancelling ?? false,
      offReason: now.offReason,
      options: now.options,
      pair: {
        charge: { low: [battery], normal: [battery] },
        gesture: "Swipe ear cup to change",
        label: now.name,
        openMode: "Off",
        timeLeft: { low: `Under ${Math.max(2, hours + 1)} hours left`, normal: `About ${hours} hour${hours === 1 ? "" : "s"} left` },
        value: "h9",
      },
      playing: up && music.playing,
      replay: () => undefined,
      scene: now.phase !== "connected" ? now.phase : now.battery !== null && battery <= now.options.warnAt ? "low" : music.playing ? "playing" : "paused",
      secondsLeft: now.secondsLeft,
      setDark: () => undefined,
      setOpen: (next) => next || post({ type: "close" }),
      setOption: (key, value) => post({ key, type: "option", value }),
      setPlaying: () => post({ type: "playPause" }),
      setScene: () => undefined,
      setSetting: (key, on) => post({ key, on, type: "setting" }),
      setVolume: (value) => {
        // Show it at once; the Mac's own answer follows.
        setNudged({ until: Date.now() + 1500, volume: value });
        post({ type: "volume", value });
      },
      settings: now.settings,
      skip: (by) => post({ type: by === 1 ? "next" : "previous" }),
      swipe: () => undefined,
      track: liveTrack,
      volume: nudged && nudged.until > Date.now() ? nudged.volume : now.volume,
    };
  }, [sample, bridge.state, bridge.artwork, bridge.colours, systemDark, nudged]);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", store.dark);
  }, [store.dark]);
  const [tintLight, tintChroma, tintHue] = store.track.tint;
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--art-light", String(tintLight));
    style.setProperty("--art-chroma", String(tintChroma));
    style.setProperty("--art-hue", String(tintHue));
    // No music on these headphones, no colour.
    style.setProperty("--art-colour", store.scene === "off" ? "0" : "1");
  }, [tintLight, tintChroma, tintHue, store.scene]);

  return <Context value={store}>{children}</Context>;
}
