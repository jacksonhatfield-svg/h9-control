import { copyFileSync } from "node:fs";
copyFileSync(new URL("../dist/index.html", import.meta.url), new URL("../preview.html", import.meta.url));
console.log("Wrote preview.html");
