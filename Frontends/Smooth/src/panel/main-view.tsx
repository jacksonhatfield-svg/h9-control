import type { Ref } from "react";
import GlowHover from "../smoothui/components/glow-hover-card";
import MotionSwitch from "../smoothui/components/motion-switch";
import PearlPress from "../smoothui/components/pearl-press";
import { useStore } from "../data/store";
import { Hero } from "./hero";
import { NowPlaying } from "./now-playing";
import { BatteryReadout, SecondReadout } from "./readouts";
import { Volume } from "./volume";

// One plate, cut into four. They share a single light, which follows the pointer.
const PLATE = [
  { element: <BatteryReadout />, id: "battery" },
  { element: <SecondReadout />, id: "second" },
  { element: <NowPlaying />, id: "music" },
  { element: <Volume />, id: "volume" },
];

const ACTION = {
  connecting: "Stop",
  low: "Hand over to iPhone",
  off: "Connect",
  paused: "Hand over to iPhone",
  playing: "Hand over to iPhone",
  reconnecting: "Stop",
} as const;

export function MainView({ settingsRef }: { settingsRef: Ref<HTMLButtonElement> }) {
  const { act, scene } = useStore();
  const action = ACTION[scene];
  return (
    <div className="flex h-(--panel-height) flex-col" data-slot="main-view">
      <Hero settingsRef={settingsRef} />
      <GlowHover
        className="mx-6 grid grid-cols-2 gap-px rounded-xl bg-border ring-[0.5px] ring-border"
        glowIntensity={0.08}
        items={PLATE}
        maskSize={320}
      />
      <PearlPress className="mx-6 mt-5 [&>span]:min-h-12" onClick={act}>
        <MotionSwitch className="place-items-center" preset="status" scene={action}>
          {action}
        </MotionSwitch>
      </PearlPress>
    </div>
  );
}
