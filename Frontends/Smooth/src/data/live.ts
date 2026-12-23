import { useEffect, useState } from "react";
import type { HistoryEvent, OffReason, Track } from "./sample";
import type { IslandEvent, Options, Settings } from "./store";

/**
 * The line to the Mac app. Inside its web view the app sends what is true now
 * with `window.h9.receive(state)`, and the panel answers through a message
 * handler called `h9`. In a browser neither exists, and the preview's sample
 * data is used instead.
 */
export interface LiveState {
  name: string;
  phase: "connected" | "connecting" | "reconnecting" | "off";
  secondsLeft: number;
  offReason: OffReason;
  /** Null until the headphones have answered. */
  battery: number | null;
  noiseCancelling: boolean | null;
  /** When this connection began, and when the last one ended: "16:20". */
  since: string | null;
  lastSeen: string | null;
  music: { title: string; artist: string; album: string; length: number; position: number; playing: boolean } | null;
  volume: number;
  settings: Settings;
  options: Options;
  activity: HistoryEvent[];
  devices: { label: string; value: string }[];
  device: string | null;
  island: IslandEvent;
}

type Message =
  | { type: "ready" | "act" | "playPause" | "next" | "previous" | "close" }
  | { type: "seek" | "volume"; value: number }
  | { type: "setting"; key: string; on: boolean }
  | { type: "option"; key: string; value: string | number | boolean }
  | { type: "choose"; value: string }
  | { type: "hold"; held: boolean };

interface Handler {
  postMessage: (message: Message) => void;
}
declare global {
  interface Window {
    webkit?: { messageHandlers?: { h9?: Handler } };
    h9?: { receive: (state: LiveState) => void; artwork: (image: string | null) => void };
  }
}

const handler = () => window.webkit?.messageHandlers?.h9;
/** True inside the Mac app. */
export const LIVE = typeof window !== "undefined" && handler() !== undefined;
/** Which of the app's two windows this is. */
export const WINDOW: "panel" | "island" = typeof window !== "undefined" && window.location.hash === "#island" ? "island" : "panel";

export const post = (message: Message) => handler()?.postMessage(message);

/* ---------- Colour from the artwork ---------- */

const NEUTRAL: Pick<Track, "light" | "tint"> = { light: ["#8f8d89", "#c9c6c0", "#f4f2ee"], tint: [0.62, 0.02, 80] };

/** sRGB, 0 to 255, to oklab's a and b: enough to find a hue. */
function hueOf(red: number, green: number, blue: number) {
  const linear = (value: number) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [linear(red), linear(green), linear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bee = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { chroma: Math.hypot(a, bee), hue: ((Math.atan2(bee, a) * 180) / Math.PI + 360) % 360 };
}

function hex(colour: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return "#888888";
  }
  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/** A tint and three lights around one hue. Yellows are lifted, or they turn olive. */
export function coloursFor(hue: number, chroma = 1): Pick<Track, "light" | "night" | "tint"> {
  if (chroma < 0.03) {
    return NEUTRAL;
  }
  const yellow = hue > 55 && hue < 115;
  const light = (turn: number, lightness: number) => hex(`oklch(${lightness} 0.19 ${(hue + turn + 360) % 360})`);
  return {
    light: [light(0, 0.76), light(34, 0.78), light(-30, 0.8)],
    // A dark panel keeps to warmer neighbours of a yellow.
    night: yellow ? [light(-18, 0.74), light(-40, 0.68), light(-6, 0.8)] : undefined,
    tint: [yellow ? 0.72 : 0.63, 0.16, hue],
  };
}

/** The strongest colour in a picture: the chroma-weighted mean of its more colourful pixels. */
function readArtwork(source: string): Promise<Pick<Track, "light" | "night" | "tint">> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onerror = () => resolve(NEUTRAL);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 24;
      canvas.height = 24;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        resolve(NEUTRAL);
        return;
      }
      context.drawImage(image, 0, 0, 24, 24);
      const { data } = context.getImageData(0, 0, 24, 24);
      let [x, y, weight] = [0, 0, 0];
      for (let at = 0; at < data.length; at += 4) {
        const { chroma, hue } = hueOf(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0);
        const pull = chroma * chroma;
        x += Math.cos((hue * Math.PI) / 180) * pull;
        y += Math.sin((hue * Math.PI) / 180) * pull;
        weight += pull;
      }
      const strength = weight ? Math.hypot(x, y) / Math.sqrt(weight * (data.length / 4)) : 0;
      resolve(coloursFor(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, strength));
    };
    image.src = source;
  });
}

/** A hue for a record with no picture, the same every time for the same words. */
export function hueFromWords(words: string) {
  let sum = 7;
  for (const letter of words) {
    sum = (sum * 31 + letter.charCodeAt(0)) % 3600;
  }
  return sum / 10;
}

/** What the Mac app last said, the artwork it sent, and the colours in it. */
export function useBridge() {
  const [state, setState] = useState<LiveState | null>(null);
  const [artwork, setArtwork] = useState<string | null>(null);
  const [colours, setColours] = useState<Pick<Track, "light" | "night" | "tint"> | null>(null);

  useEffect(() => {
    if (!LIVE) {
      return;
    }
    window.h9 = { artwork: setArtwork, receive: setState };
    post({ type: "ready" });
    return () => {
      window.h9 = undefined;
    };
  }, []);

  useEffect(() => {
    let current = true;
    setColours(null);
    if (artwork) {
      readArtwork(artwork).then((found) => current && setColours(found));
    }
    return () => {
      current = false;
    };
  }, [artwork]);

  return { artwork, colours, state };
}
