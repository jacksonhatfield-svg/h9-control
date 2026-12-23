import GlowHover from "../smoothui/components/glow-hover-card";
import MotionSwitch from "../smoothui/components/motion-switch";
import PearlPress from "../smoothui/components/pearl-press";
import { useStore, type View } from "../data/store";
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

const PLACES: readonly { label: string; view: View }[] = [
  { label: "Sound", view: "sound" },
  { label: "Listening", view: "listening" },
  { label: "Settings", view: "settings" },
];

export function MainView() {
  const { act, scene, setView } = useStore();
  const action = ACTION[scene];
  return (
    <div className="flex h-(--panel-height) flex-col" data-slot="main-view">
      <Hero />
      <GlowHover
        className="mx-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl plate"
        glowIntensity={0.06}
        items={PLATE}
        maskSize={320}
      />
      <PearlPress className="mx-6 mt-4 [&>span]:min-h-12" onClick={act}>
        <MotionSwitch className="place-items-center" preset="status" scene={action}>
          {action}
        </MotionSwitch>
      </PearlPress>
      <nav aria-label="Panel" className="mx-6 mt-auto mb-3 grid grid-cols-3 justify-items-center" data-slot="places">
        {PLACES.map(({ label, view }) => (
          <button
            className="focus-ring state-transition -mx-3 h-10 rounded-full px-3 text-muted-foreground outline-none first:justify-self-start last:justify-self-end hover:text-foreground"
            key={view}
            onClick={() => setView(view)}
            type="button"
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
