/** Sample data. Nothing here comes from real headphones or Apple Music. */

export type SceneId = "playing" | "paused" | "connecting" | "reconnecting" | "off" | "low";

export const SCENES: readonly { id: SceneId; label: string }[] = [
  { id: "playing", label: "Playing" },
  { id: "paused", label: "Paused" },
  { id: "connecting", label: "Connecting" },
  { id: "reconnecting", label: "Reconnecting" },
  { id: "off", label: "Not connected" },
  { id: "low", label: "Low battery" },
];

export interface Track {
  /** One of the three sample sleeves, or whatever names a real track. */
  id: string;
  title: string;
  artist: string;
  album: string;
  /** Seconds. */
  length: number;
  start: number;
  /** The colour the interface borrows from the artwork: oklch lightness, chroma and hue, on a pale panel. */
  tint: readonly [number, number, number];
  /** The aurora and the island's light: three #rrggbb, neighbours of the artwork's colour. */
  light: readonly [string, string, string];
  /** The same on a dark panel, where a yellow light would turn olive. */
  night?: readonly [string, string, string];
  /** Beats a minute. A sample value: the app would read it from the track, or count it. */
  bpm: number;
}

export const TRACKS: readonly Track[] = [
  {
    id: "riverside",
    title: "Riverside",
    artist: "Agnes Obel",
    album: "Philharmonics",
    length: 225,
    start: 72,
    tint: [0.62, 0.13, 165],
    light: ["#0fcf8e", "#1fd3c2", "#5cc2ff"],
    bpm: 72,
  },
  {
    id: "moan",
    title: "Moan",
    artist: "Trentemøller",
    album: "The Last Resort",
    length: 422,
    start: 138,
    tint: [0.63, 0.2, 31],
    light: ["#ff5436", "#ff3f86", "#ff9d3a"],
    bpm: 120,
  },
  {
    id: "bakerman",
    title: "Bakerman",
    artist: "Laid Back",
    album: "Hole in the Sky",
    length: 281,
    start: 41,
    tint: [0.72, 0.16, 66],
    light: ["#ffa51f", "#ff6f3c", "#ffd23f"],
    night: ["#ff8a1f", "#ff5a3c", "#ffb347"],
    bpm: 108,
  },
];

export type PairId = "h9" | "airpods";

export interface Pair {
  value: PairId;
  label: string;
  /** What you do on the headphones to change noise cancelling. */
  gesture: string;
  /** What the other listening mode is called. */
  openMode: string;
  /** Charge left, in percent. AirPods report three. */
  charge: { normal: readonly number[]; low: readonly number[] };
  timeLeft: { normal: string; low: string };
}

export const HEADPHONES: readonly [Pair, Pair] = [
  {
    value: "h9",
    label: "Beoplay H9",
    gesture: "Swipe ear cup to change",
    openMode: "Off",
    charge: { normal: [74], low: [12] },
    timeLeft: { normal: "About 10 hours left", low: "Under 2 hours left" },
  },
  {
    value: "airpods",
    label: "AirPods Pro",
    gesture: "Press a stem to change",
    openMode: "Transparency",
    charge: { normal: [82, 79, 64], low: [12, 14, 30] },
    timeLeft: { normal: "About 3 hours left", low: "Under 1 hour left" },
  },
];

export interface HistoryEvent {
  time: string;
  text: string;
}

export const NOW = "16:52";

const EARLIER: HistoryEvent[] = [
  { time: "16:20", text: "Connected" },
  { time: "15:48", text: "Handed over to iPhone" },
  { time: "14:07", text: "Reconnected after 6 seconds" },
  { time: "14:07", text: "Connection dropped" },
];

export type OffReason = "iphone" | "stopped" | "timeout";

const OFF_TEXT: Record<OffReason, string> = {
  iphone: "Handed over to iPhone",
  stopped: "Stopped reconnecting",
  timeout: "Couldn’t reconnect in 30 seconds",
};

/** The newest events first, for the state on show. */
export function activityFor(scene: SceneId, offReason: OffReason): HistoryEvent[] {
  switch (scene) {
    case "off":
      return [{ time: NOW, text: OFF_TEXT[offReason] }, ...EARLIER];
    case "reconnecting":
      return [{ time: NOW, text: "Connection dropped" }, ...EARLIER];
    case "low":
      return [{ time: NOW, text: "Battery low, 12%" }, ...EARLIER];
    default:
      return EARLIER;
  }
}

/* ---------- Sound ---------- */

/** Five parts of the music, low to high. Named for what you hear, not for hertz. */
export const PARTS = ["Kick", "Bass", "Voice", "Strings", "Cymbals"] as const;
/** Decibels either way. */
export const REACH = 6;

export type Sound = readonly number[];

/** The two axes of the Tone pad, and what each end is called. */
export const TONE_WORDS = { bottom: "Relaxed", left: "Warm", right: "Bright", top: "Energetic" } as const;
/**
 * What one axis does to the five parts, at full travel. Across tilts the sound
 * from low to high; up lifts both ends and eases the middle. They are at right
 * angles, so a place on the pad is one sound and no other.
 */
export const TONE_SHAPES = [
  [-1, -0.6, 0, 0.6, 1],
  [1, 0.4, -0.6, 0.4, 1],
] as const;

export const AS_RECORDED: Sound = [0, 0, 0, 0, 0];
export const STARTING_POINTS: readonly { label: string; sound: Sound }[] = [
  { label: "As recorded", sound: AS_RECORDED },
  { label: "Warm", sound: [2, 3, 1, -1, -3] },
  { label: "Speech", sound: [-5, -2, 4, 2, -1] },
  { label: "Late night", sound: [-4, -2, 2, 1, 0] },
];

/** Each pair keeps its own sound. */
export const SAVED_SOUND: Record<PairId, Sound> = {
  airpods: [3, 2, 0, 0, 1],
  h9: [1, -2, 3, 1, 2],
};

/* ---------- Listening ---------- */

export const SOURCES = ["Music", "Podcasts", "Everything else"] as const;

export interface Day {
  short: string;
  name: string;
  /** Minutes, in the order of SOURCES. */
  minutes: readonly [number, number, number];
}

/** The last seven days, today last. */
export const WEEK: Record<PairId, readonly Day[]> = {
  h9: [
    { short: "W", name: "Wednesday", minutes: [96, 42, 18] },
    { short: "T", name: "Thursday", minutes: [148, 35, 22] },
    { short: "F", name: "Friday", minutes: [171, 0, 41] },
    { short: "S", name: "Saturday", minutes: [38, 64, 0] },
    { short: "S", name: "Sunday", minutes: [0, 0, 0] },
    { short: "M", name: "Monday", minutes: [133, 51, 26] },
    { short: "T", name: "Today", minutes: [84, 28, 13] },
  ],
  airpods: [
    { short: "W", name: "Wednesday", minutes: [12, 34, 8] },
    { short: "T", name: "Thursday", minutes: [0, 26, 0] },
    { short: "F", name: "Friday", minutes: [19, 31, 14] },
    { short: "S", name: "Saturday", minutes: [22, 47, 0] },
    { short: "S", name: "Sunday", minutes: [41, 55, 9] },
    { short: "M", name: "Monday", minutes: [0, 22, 17] },
    { short: "T", name: "Today", minutes: [0, 0, 0] },
  ],
};

export const FACTS: Record<PairId, readonly { label: string; value: string }[]> = {
  h9: [
    { label: "Most played", value: "Agnes Obel" },
    { label: "Noise cancelling on", value: "71% of the time" },
    { label: "Connection drops", value: "3, longest 9 seconds" },
    { label: "Last full charge", value: "14 hours 20 minutes" },
  ],
  airpods: [
    { label: "Most played", value: "Laid Back" },
    { label: "Noise cancelling on", value: "38% of the time" },
    { label: "Connection drops", value: "None" },
    { label: "Last full charge", value: "3 hours 50 minutes" },
  ],
};
