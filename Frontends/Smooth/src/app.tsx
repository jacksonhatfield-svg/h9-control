import { LIVE, WINDOW } from "./data/live";
import { StoreProvider } from "./data/store";
import { Island } from "./panel/island";
import { Panel } from "./panel/panel";
import { PreviewControls } from "./preview/controls";
import { MenuBar } from "./preview/menu-bar";

export function App() {
  // Inside the Mac app there are two windows: the panel, and the island under the menu bar.
  if (LIVE) {
    return (
      <StoreProvider>
        {WINDOW === "island" ? (
          <Island />
        ) : (
          <main className="flex justify-center pt-2">
            <Panel />
          </main>
        )}
      </StoreProvider>
    );
  }
  return (
    <StoreProvider>
      <MenuBar />
      <Island />
      <main className="mx-auto flex min-h-dvh max-w-[1440px] justify-between px-12 pt-10 pb-12 max-lg:flex-col max-lg:items-center max-lg:justify-start max-lg:gap-10 max-lg:px-6">
        <div className="flex items-end max-lg:order-2 max-lg:w-full max-lg:max-w-[416px]">
          <PreviewControls />
        </div>
        <div className="mr-24 max-lg:mr-0">
          <Panel />
        </div>
      </main>
    </StoreProvider>
  );
}
