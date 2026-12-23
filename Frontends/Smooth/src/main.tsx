import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { LIVE } from "./data/live";
import "./styles.css";

// The Mac app draws the window; the page behind the panel stays clear.
if (LIVE) {
  document.documentElement.classList.add("live");
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
