import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import MotionSwitch from "../smoothui/components/motion-switch";
import { useStore } from "../data/store";
import { useKeys } from "../data/keys";
import { Backdrop } from "./backdrop";
import { ListeningView } from "./listening-view";
import { MainView } from "./main-view";
import { SettingsView } from "./settings-view";
import { SoundView } from "./sound-view";

export function Panel() {
  const { open, pair, setView, view } = useStore();
  const { held, thrown } = useKeys();
  const reduce = useReducedMotion();
  const views = useRef<HTMLDivElement>(null);
  const previous = useRef(view);

  // Move to the new view's title: it is read out, and Space still plays and pauses.
  useEffect(() => {
    if (previous.current !== view) {
      previous.current = view;
      const titles = views.current?.querySelectorAll<HTMLElement>("[data-view-title]") ?? [];
      [...titles].find((title) => !title.closest("[inert]"))?.focus({ preventScroll: true });
    }
  }, [view]);

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          animate={{ opacity: 1, scale: 1, y: 0 }}
          aria-label={pair.label}
          className="relative isolate w-[416px] max-w-[calc(100vw-16px)] origin-top overflow-hidden rounded-3xl bg-panel shadow-panel [--panel-height:752px]"
          data-slot="panel"
          exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.12 }, y: -4 }}
          id="h9-panel"
          initial={{ opacity: 0, scale: 0.985, y: -6 }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && view !== "main" && !event.defaultPrevented) {
              event.stopPropagation();
              setView("main");
            }
          }}
          role="dialog"
          transition={reduce ? { duration: 0 } : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        >
          <Backdrop />
          <div className="relative" ref={views}>
            <MotionSwitch preset="panel" reverse={view === "main"} scene={view}>
              {view === "main" ? <MainView /> : null}
              {view === "settings" ? <SettingsView held={held} /> : null}
              {view === "sound" ? <SoundView /> : null}
              {view === "listening" ? <ListeningView /> : null}
            </MotionSwitch>
          </div>
          {/* Settings shows the switch itself; anywhere else, say what the key did. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center" role="status">
            <AnimatePresence>
              {thrown && view !== "settings" ? (
                <motion.p
                  animate={{ opacity: 1, y: 0 }}
                  className="flex h-9 items-center gap-3 rounded-full bg-foreground px-4 text-panel"
                  data-slot="thrown"
                  exit={{ opacity: 0, y: reduce ? 0 : 6 }}
                  initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                  key="thrown"
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                >
                  {thrown.label}
                  <span className="opacity-70">{thrown.on ? "On" : "Off"}</span>
                </motion.p>
              ) : null}
            </AnimatePresence>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
