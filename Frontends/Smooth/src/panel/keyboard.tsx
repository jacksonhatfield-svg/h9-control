import { cn } from "../smoothui/cn";
import LatchKey from "../smoothui/components/latch-key";
import { SWITCHES } from "../data/keys";
import { useStore } from "../data/store";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM,"];
/** Ten keys and nine gaps fill the top row exactly, so it lines up with the cards. */
const GAP = "calc((100% - 320px) / 9)";
const DOES = new Set(["S", "H", "L", ","]);

/**
 * The keys on your desk, drawn. Only the ones that do something stand up. The
 * list below says the same in words, so this is left out for assistive technology.
 */
export function Keyboard({ held, onPoint }: { held: string | null; onPoint: (key: string | null) => void }) {
  const { setSetting, settings } = useStore();

  const key = (name: string, className = "") => {
    const found = SWITCHES.find((item) => item.key === name);
    const down = held === name;
    if (found) {
      const on = settings[found.setting];
      return (
        <LatchKey
          capClassName={cn(
            "block rounded-[5px] border-0 bg-linear-to-b from-key-top to-key-face shadow-key-small transition-[box-shadow,filter] duration-150 data-[latched=true]:shadow-key-small-down",
            down && "brightness-95"
          )}
          className="size-8 rounded-[7px] bg-transparent p-0 shadow-none dark:bg-transparent"
          key={name}
          lift={{ rotateX: 0, y: -3 }}
          lightClassName="top-1 right-1 size-1 shadow-none data-[on=true]:shadow-none"
          onPointerEnter={() => onPoint(name)}
          onPressedChange={(next) => setSetting(found.setting, next)}
          pressed={on}
          tabIndex={-1}
        >
          <span className="grid size-full place-items-center text-xs">{name}</span>
        </LatchKey>
      );
    }
    const acts = DOES.has(name) || name.length > 1 || "←→↑↓".includes(name);
    return (
      <span
        className={cn(
          "grid h-8 place-items-center rounded-[5px] text-xs transition-[transform,box-shadow]",
          className || "w-8",
          acts
            ? "-translate-y-[3px] bg-linear-to-b from-key-top to-key-face shadow-key-small"
            : "text-muted-foreground/60 shadow-key-flat",
          acts && down && "translate-y-0 shadow-key-small-down"
        )}
        key={name}
        onPointerEnter={() => onPoint(acts ? name : null)}
      >
        {name}
      </span>
    );
  };

  return (
    <div aria-hidden="true" className="flex flex-col gap-[7px]" data-slot="keyboard" onPointerLeave={() => onPoint(null)}>
      {ROWS.map((row, index) => (
        <div className="flex" key={row} style={{ gap: GAP, paddingLeft: [0, 9, 26][index] }}>
          {[...row].map((name) => key(name))}
        </div>
      ))}
      <div className="flex" style={{ gap: GAP, paddingLeft: 63 }}>
        {key("Space", "flex-1")}
        {["←", "↑", "↓", "→"].map((name) => key(name))}
      </div>
    </div>
  );
}
