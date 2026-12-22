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
  id: "riverside" | "moan" | "bakerman";
  title: string;
  artist: string;
  album: string;
  /** Seconds. */
  length: number;
  start: number;
  /** oklch hue of the artwork, the only colour the interface borrows. */
  hue: number;
  /** The island's light when this track is on: three #rrggbb. */
  light: readonly [string, string, string];
}

export const TRACKS: readonly Track[] = [
  {
    id: "riverside",
    title: "Riverside",
    artist: "Agnes Obel",
    album: "Philharmonics",
    length: 225,
    start: 72,
    hue: 165,
    light: ["#3f7d6a", "#8fb8a8", "#e8e2d4"],
  },
  {
    id: "moan",
    title: "Moan",
    artist: "Trentemøller",
    album: "The Last Resort",
    length: 422,
    start: 138,
    hue: 36,
    light: ["#a84a36", "#d9a08f", "#ece4da"],
  },
  {
    id: "bakerman",
    title: "Bakerman",
    artist: "Laid Back",
    album: "Hole in the Sky",
    length: 281,
    start: 41,
    hue: 82,
    light: ["#a9822c", "#dcc285", "#efe8d8"],
  },
];

export const HEADPHONES = [
  { value: "h9", label: "Beoplay H9" },
  { value: "h9-studio", label: "Beoplay H9, studio pair" },
  { value: "airpods", label: "AirPods Pro" },
] as const;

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
  { time: "13:30", text: "Connected" },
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
