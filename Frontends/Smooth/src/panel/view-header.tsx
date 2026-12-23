import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useStore } from "../data/store";

export function ViewHeader({ children, title }: { children?: ReactNode; title: string }) {
  const { setView } = useStore();
  return (
    <header className="flex items-center gap-1 px-6 pt-5" data-slot="view-header">
      <button
        aria-label="Back"
        className="focus-ring state-transition -ml-2.5 grid size-9 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground"
        onClick={() => setView("main")}
        title="Back"
        type="button"
      >
        <ChevronLeftIcon aria-hidden="true" className="size-5" strokeWidth={1.25} />
      </button>
      <h1 className="font-light text-lg outline-none" data-view-title="" tabIndex={-1}>
        {title}
      </h1>
      <div className="ml-auto flex items-center">{children}</div>
    </header>
  );
}
