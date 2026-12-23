import { cn } from "../smoothui/cn";
import { useStore } from "../data/store";
import { HeadphonesGlyph } from "../panel/glyphs";

const MENUS = ["File", "Edit", "Song", "View", "Controls", "Window", "Help"];

export function MenuBar() {
  const { battery, connected, open, pair, scene, setOpen } = useStore();
  return (
    <div className="fixed inset-x-0 top-0 z-20 flex h-8 items-center justify-between bg-panel/70 px-4 text-[13px] backdrop-blur-xl" data-slot="menu-bar">
      <div aria-hidden="true" className="flex gap-5 max-lg:hidden">
        <span className="font-medium">Music</span>
        {MENUS.map((menu) => (
          <span key={menu}>{menu}</span>
        ))}
      </div>
      <div className="ml-auto flex items-center gap-3">
        <button
          aria-controls="h9-panel"
          aria-expanded={open}
          aria-label={connected ? `${pair.label}, battery ${battery}%` : `${pair.label}, not connected`}
          className={cn(
            "focus-ring state-transition flex h-6 items-center gap-1.5 rounded-md px-2 outline-none hover:bg-muted",
            open && "bg-muted"
          )}
          data-slot="menu-bar-item"
          onClick={() => setOpen(!open)}
          type="button"
        >
          <HeadphonesGlyph className={cn("size-4", !connected && "opacity-50")} />
          {connected ? <span className={cn("tabular-nums max-sm:hidden", scene === "low" && "text-low")}>{battery}%</span> : null}
        </button>
        <span aria-hidden="true" className="whitespace-nowrap">
          <span className="mr-2 max-sm:hidden">Tue 22 Dec</span>16:52
        </span>
      </div>
    </div>
  );
}
