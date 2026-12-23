import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { LIVE } from "./data/live";
import "./styles.css";

// The Mac app draws the window; the page behind the panel stays clear.
if (LIVE) {
  document.documentElement.classList.add("live");
}

// Some viewers run this before the page's body has been read, so wait for it, and make the root if it is missing.
function mount() {
  let root = document.getElementById("root");
  if (!root) {
    root = document.createElement("div");
    root.id = "root";
    document.body.append(root);
  }
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount, { once: true });
} else {
  mount();
}
