import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import MotionSwitch from "../smoothui/components/motion-switch";
import { useStore } from "../data/store";
import { MainView } from "./main-view";
import { SettingsView } from "./settings-view";

export function Panel() {
  const { headphonesName, open, setView, view } = useStore();
  const reduce = useReducedMotion();
  const settingsButton = useRef<HTMLButtonElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const previous = useRef(view);

  // Keep the keyboard where the person is when the view changes.
  useEffect(() => {
    if (previous.current !== view) {
      previous.current = view;
      (view === "settings" ? backButton : settingsButton).current?.focus({ preventScroll: true });
    }
  }, [view]);

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          animate={{ opacity: 1, scale: 1, y: 0 }}
          aria-label={headphonesName}
          className="w-[416px] max-w-[calc(100vw-16px)] origin-top overflow-hidden rounded-3xl bg-panel shadow-panel [--panel-height:752px]"
          data-slot="panel"
          exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.12 }, y: -4 }}
          id="h9-panel"
          initial={{ opacity: 0, scale: 0.985, y: -6 }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && view === "settings" && !event.defaultPrevented) {
              event.stopPropagation();
              setView("main");
            }
          }}
          role="dialog"
          transition={reduce ? { duration: 0 } : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        >
          <MotionSwitch preset="panel" reverse={view === "main"} scene={view}>
            {view === "main" ? <MainView settingsRef={settingsButton} /> : <SettingsView backRef={backButton} />}
          </MotionSwitch>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
