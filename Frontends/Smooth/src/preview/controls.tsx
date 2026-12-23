import { cn } from "../smoothui/cn";
import { SCENES } from "../data/sample";
import { useStore } from "../data/store";

const item =
  "focus-ring state-transition flex h-8 items-center rounded-sm text-left outline-none hover:text-foreground";

/** For whoever is reviewing. Not part of the product. */
export function PreviewControls() {
  const { connected, dark, pair, replay, scene, setDark, setScene, swipe } = useStore();
  return (
    <aside aria-label="Preview controls" className="text-muted-foreground text-sm" data-slot="preview-controls">
      <fieldset>
        <legend className="mb-2 text-xs">Preview</legend>
        <div className="flex flex-col max-lg:flex-row max-lg:flex-wrap max-lg:gap-x-5">
          {SCENES.map(({ id, label }) => (
            <label
              className="state-transition relative flex h-8 cursor-pointer items-center rounded-sm hover:text-foreground has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
              key={id}
            >
              <input checked={scene === id} className="peer sr-only" name="scene" onChange={() => setScene(id)} type="radio" />
              <span className="mr-0 h-px w-0 bg-foreground transition-[width,margin] peer-checked:mr-2.5 peer-checked:w-4" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 flex flex-col items-start max-lg:mt-2 max-lg:flex-row max-lg:flex-wrap max-lg:gap-x-5">
        <button className={cn(item, "disabled:cursor-default disabled:opacity-45 disabled:hover:text-inherit")} disabled={!connected} onClick={swipe} type="button">
          {pair.value === "h9" ? "Swipe the ear cup" : "Press an AirPods stem"}
        </button>
        <button className={item} onClick={replay} type="button">
          Replay island
        </button>
        <button className={item} onClick={() => setDark(!dark)} type="button">
          {dark ? "Light appearance" : "Dark appearance"}
        </button>
      </div>
    </aside>
  );
}
